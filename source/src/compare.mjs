import { createProviderStreamAccumulator, normalizeBaseUrl, parseProviderResponse, parseProviderStreamEvents } from "./core.mjs";
import { buildComparePrompt, buildConversationMessages } from "../public/cache-probe.js";
import { anthropicPayload, geminiPayload, normalizeWire, providerEndpoint, providerHeaders } from "./provider.mjs";
import { SVG_BENCHMARK } from "../public/benchmark.js";

export { buildComparePrompt } from "../public/cache-probe.js";

const MAX_CONFIGS = 8;
const MAX_PROMPT_LENGTH = 32_000;
const MAX_OUTPUT_TOKENS = 2_048;

function safeKey(value) {
  if (typeof value !== "string" || value.trim().length < 8) throw new Error("API Key 长度无效");
  if (/\r|\n/.test(value)) throw new Error("API Key 包含非法字符");
  return value.trim();
}

function providerError(response) {
  const message = response.json?.error?.message ?? response.json?.message ?? response.text?.slice(0, 240) ?? `HTTP ${response.status}`;
  return new Error(`HTTP ${response.status}: ${String(message).replace(/\s+/g, " ").slice(0, 240)}`);
}

function normalizeReasoning(value) {
  return ["default", "none", "low", "medium", "high", "xhigh"].includes(value) ? value : "default";
}

function normalizeTemperature(value) {
  if (value === "" || value === null || value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 2) throw new Error("Temperature 必须是 0 到 2 之间的数字");
  return Math.round(number * 100) / 100;
}

function normalizeConfig(input, index) {
  const baseUrl = normalizeBaseUrl(input?.baseUrl).toString().replace(/\/$/, "");
  const apiKey = safeKey(input?.apiKey);
  const model = String(input?.model || "").trim();
  const name = String(input?.name || `配置 ${index + 1}`).trim();
  if (!model || model.length > 160 || /[\r\n]/.test(model)) throw new Error(`第 ${index + 1} 个配置的模型名无效`);
  if (!name || name.length > 80 || /[\r\n]/.test(name)) throw new Error(`第 ${index + 1} 个配置的名称无效`);
  const wire = normalizeWire(input?.wire);
  const temperature = normalizeTemperature(input?.temperature);
  if (wire === "anthropic" && temperature > 1) throw new Error("Anthropic Temperature 必须是 0 到 1 之间的数字");
  return {
    id: String(input?.id || `config-${index + 1}`).slice(0, 80),
    name,
    baseUrl,
    apiKey,
    model,
    wire,
    reasoningEffort: normalizeReasoning(input?.reasoningEffort),
    temperature,
  };
}

export function validateCompareInput(input) {
  const prompt = String(input?.prompt || "").trim();
  if (!prompt) throw new Error("请输入提示词");
  if (prompt.length > MAX_PROMPT_LENGTH) throw new Error("提示词不能超过 32,000 个字符");
  if (input && Object.hasOwn(input, "cacheProbe") && typeof input.cacheProbe !== "boolean") throw new Error("cacheProbe 必须是布尔值");
  const cacheProbe = input?.cacheProbe === true;
  if (input && Object.hasOwn(input, "conversation") && typeof input.conversation !== "boolean") throw new Error("conversation 必须是布尔值");
  const conversation = input?.conversation === true;
  buildComparePrompt(prompt, { cacheProbe, conversation });
  if (!Array.isArray(input?.configs) || input.configs.length === 0) throw new Error("至少选择一个 API 配置");
  if (input.configs.length > MAX_CONFIGS) throw new Error(`最多同时运行 ${MAX_CONFIGS} 个配置`);
  const configs = input.configs.map(normalizeConfig);
  if (new Set(configs.map((config) => config.id)).size !== configs.length) throw new Error("模型配置 ID 不能重复");
  const histories = new Map();
  if (conversation) {
    const source = input.histories;
    if (source !== undefined && (!source || typeof source !== "object" || Array.isArray(source))) throw new Error("histories 必须是按配置 ID 保存的对话历史");
    for (const config of configs) {
      const history = source && Object.hasOwn(source, config.id) ? source[config.id] : [];
      histories.set(config.id, buildConversationMessages(prompt, history));
    }
  }
  return { prompt, configs, cacheProbe, conversation, histories };
}

function responsePayload(config, prompt, maxOutputTokens) {
  const payload = {
    model: config.model,
    input: prompt,
    max_output_tokens: maxOutputTokens,
    store: false,
    stream: true,
  };
  if (config.temperature !== undefined) payload.temperature = config.temperature;
  if (config.reasoningEffort !== "default" && config.reasoningEffort !== "none") {
    // Ask Responses-compatible providers for a displayable summary. This is not hidden chain-of-thought.
    payload.reasoning = { effort: config.reasoningEffort, summary: "auto" };
  }
  return payload;
}

function chatPayload(config, prompt, maxOutputTokens) {
  const payload = {
    model: config.model,
    messages: [{ role: "user", content: prompt }],
    max_completion_tokens: maxOutputTokens,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (config.temperature !== undefined) payload.temperature = config.temperature;
  if (config.reasoningEffort !== "default" && config.reasoningEffort !== "none") payload.reasoning_effort = config.reasoningEffort;
  return payload;
}

export function createDeltaBatcher(emit, identity, options = {}) {
  const delay = options.delay ?? 48;
  const schedule = options.schedule ?? ((callback, milliseconds) => setTimeout(callback, milliseconds));
  const cancel = options.cancel ?? ((timer) => clearTimeout(timer));
  let textDelta = "";
  let reasoningDelta = "";
  let timer = null;

  const drain = () => {
    timer = null;
    if (!textDelta && !reasoningDelta) return;
    const result = { ...identity, textDelta, reasoningDelta };
    textDelta = "";
    reasoningDelta = "";
    emit({ type: "delta", result });
  };

  return {
    queue(delta = {}) {
      textDelta += delta.textDelta || "";
      reasoningDelta += delta.reasoningDelta || "";
      if ((!textDelta && !reasoningDelta) || timer !== null) return;
      timer = schedule(drain, delay);
    },
    flush() {
      if (timer !== null) cancel(timer);
      drain();
    },
  };
}

async function requestWire(config, wire, prompt, requester, signal, onDelta = () => {}, messages = null, cacheProbe = false, maxOutputTokens = MAX_OUTPUT_TOKENS) {
  const accumulator = createProviderStreamAccumulator(wire);
  let receivedStreamEvent = false;
  const body = wire === "gemini" ? geminiPayload(config, prompt, maxOutputTokens, { messages })
    : wire === "anthropic" ? anthropicPayload(config, prompt, maxOutputTokens, { stream: true })
    : wire === "responses" ? responsePayload(config, prompt, maxOutputTokens) : chatPayload(config, prompt, maxOutputTokens);
  if (messages && wire !== "gemini") {
    if (wire === "responses") body.input = messages;
    else body.messages = messages;
  }
  if (wire === "anthropic" && (cacheProbe || messages)) {
    // Keep the initial prefix cacheable and move a second breakpoint with the conversation.
    const last = body.messages.length - 1;
    body.messages = body.messages.map((message, index) => index === 0 || index === last
      ? { ...message, content: [{ type: "text", text: message.content, cache_control: { type: "ephemeral" } }] }
      : message);
  }
  const response = await requester(providerEndpoint(config, wire, { stream: true }), {
    method: "POST",
    headers: { ...providerHeaders(wire, config.apiKey), accept: "text/event-stream" },
    body,
    signal,
    // Compare runs are intentionally unbounded; the browser exposes a manual stop button.
    timeoutMs: 0,
    maxBytes: 4 * 1024 * 1024,
    stream: true,
    retainStreamData: false,
    onStreamEvent: (event) => {
      receivedStreamEvent = true;
      const parsedEvent = accumulator.push(event);
      if (parsedEvent.textDelta || parsedEvent.reasoningDelta) {
        onDelta({ textDelta: parsedEvent.textDelta || "", reasoningDelta: parsedEvent.reasoningDelta || "" });
      }
    },
  });
  if (!response.ok) throw providerError(response);
  if (!response.json && !response.streamed) throw new Error("上游成功响应不是 JSON");
  const parsed = response.streamed
    ? receivedStreamEvent ? accumulator.finish() : parseProviderStreamEvents(response.streamEvents || [], wire)
    : parseProviderResponse(response.json, wire);
  return {
    text: parsed.text || "",
    reasoningText: parsed.reasoningText || parsed.thinking || "",
    usage: parsed.usage || {},
    id: parsed.id || "",
    model: parsed.model || config.model,
    wire,
    totalMs: response.totalMs,
  };
}

export async function runComparison(rawInput, emit = (_event) => {}, requester, signal) {
  const { prompt, configs, cacheProbe, conversation, histories } = validateCompareInput(rawInput);
  const maxOutputTokens = prompt === SVG_BENCHMARK.prompt ? 32_768 : MAX_OUTPUT_TOKENS;
  const effectivePrompt = buildComparePrompt(prompt, { cacheProbe, conversation });
  emit({ type: "start", total: configs.length, promptLength: effectivePrompt.length, cacheProbe });
  let completed = 0;
  await Promise.all(configs.map(async (config) => {
    const startedAt = Date.now();
    const timingStartedAt = performance.now();
    let firstTokenMs = null;
    let partialText = "";
    let partialReasoning = "";
    try {
      const candidates = config.wire === "auto" ? ["responses", "chat-completions"] : [config.wire];
      let result;
      let lastError;
      for (const wire of candidates) {
        const deltaBatcher = createDeltaBatcher(emit, { id: config.id, name: config.name, model: config.model });
        try {
          result = await requestWire(config, wire, effectivePrompt, requester, signal, (delta) => {
            // Timestamp answer content before delta batching; reasoning is not the answer's first token.
            if (firstTokenMs === null && delta.textDelta) {
              firstTokenMs = Math.max(0, Math.round(performance.now() - timingStartedAt));
              emit({ type: "timing", result: { id: config.id, firstTokenMs } });
            }
            partialText += delta.textDelta || "";
            partialReasoning += delta.reasoningDelta || "";
            deltaBatcher.queue(delta);
          }, histories.get(config.id), cacheProbe, maxOutputTokens);
          deltaBatcher.flush();
          break;
        } catch (error) {
          deltaBatcher.flush();
          lastError = error;
          if (config.wire !== "auto" || !/HTTP (404|405)/.test(String(error?.message))) break;
        }
      }
      if (!result) throw lastError || new Error("接口请求失败");
      completed += 1;
      emit({
        type: "result",
        completed,
        total: configs.length,
        result: { id: config.id, name: config.name, model: result.model, text: result.text, reasoningText: result.reasoningText, thinking: result.reasoningText, usage: result.usage, wire: result.wire, firstTokenMs, totalMs: result.totalMs || Date.now() - startedAt },
      });
    } catch (error) {
      completed += 1;
      const message = String(error?.message || error).slice(0, 400);
      const hasPartialOutput = Boolean(partialText || partialReasoning);
      emit({ type: "result", completed, total: configs.length, result: {
        id: config.id,
        name: config.name,
        model: config.model,
        text: partialText,
        reasoningText: partialReasoning,
        thinking: partialReasoning,
        usage: {},
        wire: null,
        firstTokenMs,
        totalMs: Date.now() - startedAt,
        error: message,
        notice: hasPartialOutput ? `请求中断：${message} 已保留此前收到的内容。` : undefined,
      } });
    }
  }));
  emit({ type: "complete", total: configs.length });
}
