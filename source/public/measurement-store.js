import { BENCHMARK, judgeResult } from "./benchmark.js";
import { estimateCost, readUsage } from "./usage-metrics.js";

export const MEASUREMENT_LIMIT = 500;

const MEASUREMENT_VERSION = 1;
const VERDICTS = new Set(["correct", "incorrect", "unscored", "error", "empty"]);

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function identifier(value, limit) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= limit && !/[\u0000-\u001f\u007f-\u009f]/u.test(text) ? text : null;
}

function finiteAmount(value, signed = false) {
  return Number.isFinite(value) && (signed || value >= 0) ? value : null;
}

function cleanUsage(value) {
  const usage = readUsage(value);
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
    cachedInputTokens: usage.cachedInputTokens,
    reasoningTokens: usage.reasoningTokens,
  };
}

function cleanCost(value) {
  const source = isRecord(value) ? value : {};
  const usd = finiteAmount(source.usd);
  return {
    usd,
    savingsUsd: finiteAmount(source.savingsUsd, true),
    complete: source.complete === true && usd !== null,
    cachedPriceKnown: source.cachedPriceKnown === true,
  };
}

function cleanEntry(value) {
  if (!isRecord(value)) return null;
  const id = identifier(value.id, 256);
  const configId = identifier(value.configId, 80);
  const model = identifier(value.model, 160);
  if (!id || !configId || !model || !Number.isSafeInteger(value.at) || value.at < 0 || !VERDICTS.has(value.verdict)) return null;
  const entry = {
    id,
    at: value.at,
    configId,
    model,
    verdict: value.verdict,
    usage: cleanUsage(value.usage),
    cost: cleanCost(value.cost),
    totalMs: finiteAmount(value.totalMs),
  };
  const experimentId = identifier(value.experimentId, 100);
  if (experimentId) entry.experimentId = experimentId;
  if (value.cacheProbe === true) entry.cacheProbe = true;
  if (value.conversation === true) entry.conversation = true;
  if (Number.isInteger(value.round) && value.round >= 1 && value.round <= 10) entry.round = value.round;
  return entry;
}

export function normalizeMeasurements(value) {
  const source = isRecord(value) && value.version === MEASUREMENT_VERSION && Array.isArray(value.entries) ? value.entries : [];
  const seen = new Set();
  const entries = [];
  for (const candidate of source) {
    const entry = cleanEntry(candidate);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(entry);
  }
  entries.sort((left, right) => left.at - right.at);
  return { version: MEASUREMENT_VERSION, entries: entries.slice(-MEASUREMENT_LIMIT) };
}

export function createMeasurement(result, config, { at = Date.now(), prompt = BENCHMARK.prompt, id } = {}) {
  if (!isRecord(result) || !isRecord(config) || result.loading || result.pending) return null;
  if (typeof prompt !== "string" || prompt.trim() !== BENCHMARK.prompt.trim()) return null;
  const verdict = judgeResult(result, prompt);
  const cost = Object.hasOwn(result, "cost") ? result.cost : estimateCost(result.usage, result.pricing || config.pricing);
  return cleanEntry({
    id: id ?? result.measurementId,
    at,
    configId: config.id,
    model: config.model,
    verdict: verdict.state,
    usage: result.usage,
    cost,
    totalMs: result.totalMs,
    experimentId: result.experimentId,
    cacheProbe: result.cacheProbe,
    conversation: result.conversation,
    round: result.round,
  });
}

export function appendMeasurement(ledger, entry) {
  const base = normalizeMeasurements(ledger);
  const clean = cleanEntry(entry);
  if (!clean || base.entries.some((candidate) => candidate.id === clean.id)) return base;
  return normalizeMeasurements({ version: MEASUREMENT_VERSION, entries: [...base.entries, clean] });
}

export function measurementsFor(ledger, configs, { experimentId = null } = {}) {
  const modelsByConfig = new Map();
  for (const config of Array.isArray(configs) ? configs : []) {
    const id = identifier(config?.id, 80);
    const model = identifier(config?.model, 160);
    if (!id || !model) continue;
    if (!modelsByConfig.has(id)) modelsByConfig.set(id, new Set());
    modelsByConfig.get(id).add(model);
  }
  return normalizeMeasurements(ledger).entries.filter((entry) => modelsByConfig.get(entry.configId)?.has(entry.model) && (experimentId === null || entry.experimentId === experimentId));
}
