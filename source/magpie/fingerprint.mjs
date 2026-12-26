import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { generateChallenges, loadDetector, buildRequest, parseNumbers } from "./vendor/lmfpd-sdk/index.js";
import { createProviderStreamAccumulator, parseProviderResponse } from "../src/core.mjs";
import { providerEndpoint, providerHeaders } from "../src/provider.mjs";
import { resultTokenCount } from "../public/benchmark.js";

const source = new URL(import.meta.url.endsWith("/fingerprint.mjs") ? "../../references/" : "./references/", import.meta.url);
const formats = { responses:"responses", "chat-completions":"chat_completions", anthropic:"messages" };
let loading;
export async function referenceInfo() {
  const manifest = JSON.parse(await readFile(new URL("unified_bank.json", source), "utf8"));
  if (manifest.schema !== "lmfpd-data-v1" || !manifest.models?.length) throw new Error("参考库格式不正确");
  return { count:manifest.models.length, date:manifest.built_at, hash:manifest.files["shared_detector.bin"].sha256 };
}

async function openBank() {
  const info = await referenceInfo();
  const file = await readFile(new URL("shared_detector.bin", source));
  if (createHash("sha256").update(file).digest("hex") !== info.hash) throw new Error("参考库校验失败");
  const detector = await loadDetector({ source:fileURLToPath(source) });
  return { detector, info };
}

function errorMessage(data) {
  for (const value of [data?.error?.message, data?.response?.error?.message, data?.message,
    data?.response?.incomplete_details?.reason, data?.incomplete_details?.reason]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

async function sample(config, challenge, request, signal, progress) {
  const protocols = config.wire === "auto" ? ["responses","chat-completions"] : [config.wire];
  for (const wire of protocols) {
    signal.throwIfAborted();
    const payload = buildRequest({ ...config, api:formats[wire], effort:config.reasoningEffort, stream:true }, challenge.prompt);
    if (payload.error) throw new Error("指纹请求参数无效");
    const body = payload.body;
    if (wire === "responses") body.max_output_tokens = 8192;
    else body.max_tokens = 8192;
    let text = "", last = 0, ended = false, failed = false, detail = "";
    const stream = createProviderStreamAccumulator(wire);
    const response = await request(providerEndpoint(config, wire), {
      method:"POST", body, headers:{...providerHeaders(wire, config.apiKey), accept:"text/event-stream"},
      signal, timeoutMs:120000, maxBytes:4*1024*1024, stream:true, retainStreamData:false,
      onStreamEvent(event) {
        if (event.error || ["error","response.failed","response.incomplete"].includes(event.type)) {
          failed = true;
          detail ||= errorMessage(event);
        }
        if (event.type === "response.completed" || event.type === "message_stop" || event.choices?.[0]?.finish_reason === "stop") ended = true;
        text += stream.push(event).textDelta || "";
        if (performance.now() - last > 180) {
          last = performance.now();
          progress(parseNumbers(text).length);
        }
      },
    });
    if (!response.ok) {
      if (protocols.length === 2 && wire === "responses" && [404,405].includes(response.status)) continue;
      const plainText = response.headers?.get("content-type")?.includes("text/plain") && !response.json
        ? response.text?.trim() : "";
      return { error: `网关返回 HTTP ${response.status}`, detail:errorMessage(response.json) || detail || plainText, wire };
    }
    if (response.streamed && (!ended || failed)) return { error:"输出流未完整结束", detail, wire };
    const data = response.json;
    if (!response.streamed && (data?.error || ["failed","incomplete"].includes(data?.status) ||
        data?.choices?.[0]?.finish_reason === "length" || data?.stop_reason === "max_tokens")) return { error:"输出未完成", detail:errorMessage(data), wire };
    const result = response.streamed ? stream.finish() : parseProviderResponse(data, wire);
    return { wire, text:result.text || "", count:parseNumbers(result.text).length, ms:response.totalMs,
      tokens:resultTokenCount(result.usage || {}) };
  }
}

async function evaluate(config, challenges, detector, request, emit, signal, sanitizeError) {
  const id = config.id;
  const started = performance.now();
  // Report progress as each reply arrives, but score and save in challenge order.
  const collected = await Promise.all(challenges.map(async (challenge,index) => {
    signal.throwIfAborted();
    const expected = challenge.expected_count;
    const report = (count, state = "running") => emit({type:"sample",id,index,expected,count,state});
    report(0);
    let result;
    try {
      result = await sample(config, challenge, request, signal, report);
    } catch (error) {
      signal.throwIfAborted();
      result = { error:error.name === "TimeoutError" ? "采样超时" : "网关请求失败或输出格式无效" };
    }
    signal.throwIfAborted();
    const count = result.count || 0;
    const error = result.error || (count < Math.ceil(expected * 0.55) ? "有效数字不足" : "");
    report(count, error ? "failed" : "done");
    return {
      stats: {expected, count, error, detail:result.detail ? sanitizeError(result.detail) : undefined,
        wire:result.wire, ms:result.ms, tokens:result.tokens},
      output: error ? null : {text:result.text, expected_count:expected},
    };
  }));
  signal.throwIfAborted();
  const samples = collected.map(entry => entry.stats);
  const outputs = collected.map(entry => entry.output).filter(Boolean);
  const analysis = outputs.length ? detector.analyze(outputs) : null;
  const decision = analysis?.decision || "unscorable";
  const candidates = ["scored","partial"].includes(decision) ? analysis.results.map(item => ({
    name:item.display_name || item.model, model:item.model, family:item.family_name,
    probability:decision === "scored" && Number.isFinite(item.probability) ? item.probability : null,
  })) : [];
  const result = { id, model:config.model, decision, candidates, completeRanking:true, samples, used:analysis?.used_outputs || 0,
    elapsed:Math.round(performance.now()-started), at:Date.now() };
  emit({type:"rating", result});
}

export async function runFingerprint({configs,sanitizeError}, emit, request, signal) {
  loading ??= openBank().catch(error => { loading = null; throw error; });
  const {detector,info} = await loading.catch(() => { throw new Error("本地参考库读取失败，请检查插件安装文件"); });
  signal.throwIfAborted();
  const challenges = generateChallenges(3);
  emit({type:"start", total:configs.length, count:info.count, date:info.date});
  // Share challenges across targets, never the replies or the account route.
  await Promise.all(configs.map(config => evaluate(config, challenges, detector, request, emit, signal, sanitizeError)));
  signal.throwIfAborted();
  emit({type:"complete"});
}
