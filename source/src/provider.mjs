import { buildEndpoint } from "./core.mjs";

export function normalizeWire(value) {
  return ["auto", "responses", "chat-completions", "anthropic", "gemini"].includes(value) ? value : "auto";
}

export function providerResource(wire, model, stream = false) {
  if (wire === "gemini") return `models/${encodeURIComponent(String(model).replace(/^models\//, ""))}:${stream ? "streamGenerateContent" : "generateContent"}`;
  if (wire === "anthropic") return "messages";
  return wire === "responses" ? "responses" : "chat/completions";
}

export function providerEndpoint(config, wire, { stream = false, resource } = {}) {
  const url = buildEndpoint(config.baseUrl, resource || providerResource(wire, config.model, stream), wire === "gemini" ? "v1beta" : "v1");
  if (wire === "gemini" && stream) url.searchParams.set("alt", "sse");
  return url;
}

export function providerHeaders(wire, apiKey) {
  if (wire === "gemini") return { "x-goog-api-key": apiKey };
  return wire === "anthropic"
    ? { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }
    : { authorization: `Bearer ${apiKey}` };
}

export function geminiPayload(config, prompt, maxTokens, { thinking = true, messages } = {}) {
  const model = String(config.model).replace(/^models\//, "");
  const payload = {
    contents: (messages || [{ role: "user", content: prompt }]).map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    generationConfig: { maxOutputTokens: /^gemini-2\.0-flash(?:-|$)/i.test(model) ? Math.min(maxTokens, 8192) : maxTokens },
  };
  if (config.temperature !== undefined && config.temperature !== null) payload.generationConfig.temperature = config.temperature;
  const effort = config.reasoningEffort;
  if (!thinking || !effort || effort === "default") return payload;
  if (/^gemini-2\.0(?:-|$)/i.test(model) && effort === "none") return payload;
  if (/^gemini-2\.5-(?:flash|pro)(?:-|$)/i.test(model)) {
    if (effort === "none" && /^gemini-2\.5-pro(?:-|$)/i.test(model)) throw new Error("该 Gemini Pro 模型不支持完全关闭思考，请选择默认或具体推理强度");
    const budget = { none: 0, low: 1024, medium: 2048, high: 4096, xhigh: 8192 }[effort];
    payload.generationConfig.thinkingConfig = { thinkingBudget: budget, ...(budget ? { includeThoughts: true } : {}) };
    if (budget) payload.generationConfig.maxOutputTokens = Math.max(maxTokens, budget + 1024);
  } else if (/^gemini-3(?:\.\d+)?-(?:flash|pro)(?:-|$)/i.test(model)) {
    if (effort === "none") throw new Error("Gemini 3 不支持完全关闭思考，请选择默认或具体推理强度");
    if (effort === "medium" && /-pro(?:-|$)/i.test(model)) throw new Error("该 Gemini Pro 模型支持低或高思考强度，请调整设置");
    payload.generationConfig.thinkingConfig = { thinkingLevel: effort === "xhigh" ? "high" : effort, includeThoughts: true };
  } else {
    throw new Error("该 Gemini 模型的思考参数支持情况未知，请选择默认思考强度");
  }
  return payload;
}

function anthropicCapabilities(model) {
  const nextGeneration = /claude-(?:[a-z]+-)?(?:[5-9]|[1-9]\d+)(?:\D|$)/i.test(model);
  const mythosPreview = /claude-mythos-preview(?:\D|$)/i.test(model);
  return {
    adaptive: nextGeneration || mythosPreview || /claude-(?:opus|sonnet)-4[-.](?:[6-9]|\d{2,})(?:\D|$)/i.test(model),
    fixedSampling: nextGeneration || mythosPreview || /claude-opus-4[-.](?:[7-9]|\d{2,})(?:\D|$)/i.test(model),
    requiresThinking: mythosPreview || /claude-(?:fable|mythos)-(?:[5-9]|[1-9]\d+)(?:\D|$)/i.test(model)
      || /claude-(?:opus|sonnet)-5[-.]5(?:\D|$)/i.test(model),
    autoTools: /claude-(?:opus|sonnet)-5[-.]5(?:\D|$)|claude-(?:fable|mythos)-5[-.]1(?:\D|$)/i.test(model),
  };
}

export function anthropicToolChoice(model, name) {
  return anthropicCapabilities(model).autoTools ? { type: "auto" } : { type: "tool", name };
}

export function anthropicPayload(config, prompt, maxTokens, { stream = false, thinking = true } = {}) {
  const payload = {
    model: config.model,
    messages: [{ role: "user", content: prompt }],
    max_tokens: maxTokens,
    ...(stream ? { stream: true } : {}),
  };
  const capabilities = anthropicCapabilities(config.model);
  const effort = config.reasoningEffort;
  if (thinking && effort === "none") {
    if (capabilities.requiresThinking) throw new Error("该 Claude 模型不支持完全关闭思考，请选择默认或具体推理强度");
    payload.thinking = { type: "disabled" };
    if (/claude-(?:opus-5(?:\D|$)|haiku-5[-.]5(?:\D|$))/i.test(config.model)) payload.output_config = { effort: "high" };
  }
  else if (thinking && ["low", "medium", "high", "xhigh"].includes(effort)) {
    if (capabilities.adaptive) {
      payload.thinking = { type: "adaptive" };
      payload.output_config = { effort: effort === "xhigh" ? "high" : effort };
    } else {
      const budget = { low: 1024, medium: 2048, high: 4096, xhigh: 8192 }[effort];
      payload.thinking = { type: "enabled", budget_tokens: budget };
      payload.max_tokens = Math.max(maxTokens, budget + 1024);
    }
  }
  // Recent Claude models reject sampling overrides even with thinking off.
  if (!capabilities.fixedSampling && (!payload.thinking || payload.thinking.type === "disabled")) {
    if (config.temperature !== undefined && config.temperature !== null) payload.temperature = config.temperature;
  }
  return payload;
}
