import { normalizePricing, readUsage } from "./usage-metrics.js";

export const RESULT_SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const USAGE_KEYS = [
  "prompt_tokens",
  "completion_tokens",
  "total_tokens",
  "input_tokens",
  "output_tokens",
  "inputTokens",
  "outputTokens",
  "totalTokens",
  "cachedInputTokens",
  "reasoningTokens",
];

function cleanUsage(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const usage = readUsage(value);
  const clean = Object.fromEntries(USAGE_KEYS
    .filter((key) => Number.isSafeInteger(value[key]) && value[key] >= 0)
    .map((key) => [key, value[key]]));
  const aliases = { inputTokens: ["inputTokens", "input_tokens", "prompt_tokens"], outputTokens: ["outputTokens", "output_tokens", "completion_tokens"], totalTokens: ["totalTokens", "total_tokens"], cachedInputTokens: ["cachedInputTokens"], reasoningTokens: ["reasoningTokens"] };
  for (const [key, names] of Object.entries(aliases)) {
    if (usage[key] === null) names.forEach((name) => { delete clean[name]; });
    else if (!["inputTokens", "outputTokens", "totalTokens"].includes(key)) clean[key] = usage[key];
  }
  if (Object.hasOwn(value, "cacheCreationInputTokens")) {
    clean.cacheCreationInputTokens = Number.isSafeInteger(value.cacheCreationInputTokens) && value.cacheCreationInputTokens >= 0
      ? value.cacheCreationInputTokens : null;
  }
  return clean;
}

function cleanResult(value) {
  if (!value || typeof value !== "object" || !String(value.id || "").trim()) return null;
  const result = {
    id: String(value.id),
    name: String(value.name || "未命名配置"),
    model: String(value.model || "未知模型"),
    text: String(value.text || ""),
    reasoningText: String(value.reasoningText || value.thinking || ""),
    thinking: String(value.thinking || value.reasoningText || ""),
    usage: cleanUsage(value.usage),
    wire: typeof value.wire === "string" ? value.wire : null,
    firstTokenMs: Number.isFinite(value.firstTokenMs) && value.firstTokenMs >= 0 ? Math.round(value.firstTokenMs) : null,
    totalMs: Number.isFinite(value.totalMs) ? Math.max(0, Math.round(value.totalMs)) : 0,
    loading: Boolean(value.loading),
    pending: Boolean(value.pending) && !Boolean(value.loading),
    best: Boolean(value.best),
  };
  if (typeof value.error === "string" && value.error) result.error = value.error;
  if (typeof value.notice === "string" && value.notice) result.notice = value.notice;
  if (value.pricing) result.pricing = normalizePricing(value.pricing);
  if (value.cost && typeof value.cost === "object") result.cost = {
    usd: Number.isFinite(value.cost.usd) && value.cost.usd >= 0 ? value.cost.usd : null,
    savingsUsd: Number.isFinite(value.cost.savingsUsd) ? value.cost.savingsUsd : null,
    complete: value.cost.complete === true && Number.isFinite(value.cost.usd) && value.cost.usd >= 0,
    cachedPriceKnown: value.cost.cachedPriceKnown === true,
  };
  if (typeof value.measurementId === "string") result.measurementId = value.measurementId.slice(0, 100);
  if (typeof value.experimentId === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(value.experimentId)) result.experimentId = value.experimentId;
  if (value.cacheProbe === true) result.cacheProbe = true;
  if (value.conversation === true) result.conversation = true;
  if (Number.isInteger(value.round) && value.round >= 1 && value.round <= 10) result.round = value.round;
  return result;
}

export function createResultSnapshot({ prompt = "", results = [], savedAt = Date.now() } = {}) {
  const cleanResults = (Array.isArray(results) ? results : [])
    .slice(0, 8)
    .map(cleanResult)
    .filter(Boolean);
  if (!cleanResults.length) return null;
  return {
    version: 1,
    savedAt,
    prompt: String(prompt),
    results: cleanResults,
  };
}

export function restoreResultSnapshot(value, {
  now = Date.now(),
  maxAgeMs = RESULT_SNAPSHOT_MAX_AGE_MS,
  allowedIds = null,
} = {}) {
  let snapshot = value;
  if (typeof snapshot === "string") {
    try { snapshot = JSON.parse(snapshot); } catch { return null; }
  }
  if (!snapshot || snapshot.version !== 1 || !Number.isFinite(snapshot.savedAt)) return null;
  if (snapshot.savedAt > now + 60_000 || now - snapshot.savedAt > maxAgeMs) return null;

  let interrupted = false;
  const allowed = allowedIds instanceof Set ? allowedIds : null;
  const results = (Array.isArray(snapshot.results) ? snapshot.results : [])
    .map(cleanResult)
    .filter(Boolean)
    .filter((result) => !allowed || allowed.has(result.id))
    .map((result) => {
      if (!result.loading) return result;
      interrupted = true;
      const hasPartialOutput = Boolean(result.text || result.reasoningText);
      return {
        ...result,
        loading: false,
        error: hasPartialOutput ? undefined : "上次运行在页面关闭前尚未完成。",
        notice: hasPartialOutput ? "上次运行在页面关闭前中断，已恢复当时收到的内容。" : undefined,
      };
    });
  if (!results.length) return null;
  return { savedAt: snapshot.savedAt, prompt: String(snapshot.prompt || ""), results, interrupted };
}

export function settleInterruptedResult(result, message) {
  if (!result?.loading) return result;
  const hasPartialOutput = Boolean(result.text || result.reasoningText || result.thinking);
  const status = String(message || "运行已中断").trim();
  const sentence = /[。！？.!?]$/.test(status) ? status : `${status}。`;
  return {
    ...result,
    loading: false,
    error: hasPartialOutput ? undefined : status,
    notice: hasPartialOutput ? `${sentence}已收到的答案和思考内容已保留。` : undefined,
  };
}

export function settlePendingResults(results, message, totalMs = 0) {
  const settledIds = [];
  const nextResults = (Array.isArray(results) ? results : []).map((result) => {
    if (!result?.loading) return result;
    settledIds.push(result.id);
    return settleInterruptedResult({
      ...result,
      totalMs: result.totalMs || Math.max(0, Math.round(totalMs)),
    }, message);
  });
  return { results: nextResults, settledIds };
}
