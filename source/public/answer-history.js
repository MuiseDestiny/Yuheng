import { BENCHMARK, benchmarkForPrompt, judgeResult, normalizeAnswer } from "./benchmark.js";

export const HISTORY_VERSION = 1;
export const HISTORY_LIMIT = 50;
export const HISTORY_WINDOW = 5;
export const HISTORY_STATES = Object.freeze(["correct", "incorrect", "unscored", "error", "empty"]);
export const HISTORY_LABELS = Object.freeze({ correct: "正确", incorrect: "错误", unscored: "需核对", error: "未完成", empty: "无答案" });

const STATE_SET = new Set(HISTORY_STATES);
const EXCERPT_LENGTH = 24;
const NOTE_LENGTH = 80;
const DAY_MS = 86_400_000;

export function historyHost(baseUrl) {
  try { return new URL(String(baseUrl ?? "")).host; } catch { return ""; }
}

function excerpt(text, length = EXCERPT_LENGTH) {
  const characters = Array.from(String(text ?? "").replace(/\s+/g, " ").trim());
  if (!characters.length) return null;
  return characters.length > length ? `${characters.slice(0, length - 1).join("")}…` : characters.join("");
}

function cleanEntry(value) {
  if (!value || typeof value !== "object") return null;
  const at = Number(value.at);
  if (!Number.isFinite(at) || at <= 0 || !STATE_SET.has(value.state)) return null;
  const totalMs = Number(value.totalMs);
  // Legacy entries keep only an excerpt; upgrade only when that saved text proves a match.
  const accepted = (!value.benchmark || value.benchmark === BENCHMARK.id) && value.conversation !== true && ["unscored", "incorrect"].includes(value.state)
    && typeof value.answer === "string" && normalizeAnswer(value.answer) === BENCHMARK.answer;
  return {
    at: Math.round(at),
    state: accepted ? "correct" : value.state,
    answer: typeof value.answer === "string" ? excerpt(value.answer, 40) : null,
    note: typeof value.note === "string" ? excerpt(value.note, NOTE_LENGTH) : null,
    totalMs: value.totalMs != null && Number.isFinite(totalMs) ? Math.max(0, Math.round(totalMs)) : null,
    model: String(value.model ?? "").slice(0, 160),
    effort: String(value.effort || "default").slice(0, 20),
    host: String(value.host ?? "").slice(0, 255),
    cacheProbe: value.cacheProbe === true,
    ...(typeof value.benchmark === "string" ? { benchmark: value.benchmark } : {}),
    ...(value.conversation === true ? { conversation: true } : {}),
  };
}

function ownEntries(models, id) {
  return models && Object.hasOwn(models, id) && Array.isArray(models[id]) ? models[id] : [];
}

/**
 * Restore stored history. Entries are kept per configuration in chronological order,
 * and configurations that no longer exist can be pruned with `allowedIds`.
 */
export function normalizeHistory(value, allowedIds = null) {
  const source = value && typeof value === "object" && value.version === HISTORY_VERSION && value.models && typeof value.models === "object" && !Array.isArray(value.models) ? value.models : {};
  const allowed = allowedIds instanceof Set ? allowedIds : null;
  // Object.fromEntries defines own properties, so IDs such as "__proto__" stay inert data.
  const models = Object.fromEntries(Object.keys(source).flatMap((id) => {
    if (allowed && !allowed.has(id)) return [];
    const entries = ownEntries(source, id).map(cleanEntry).filter(Boolean).sort((a, b) => a.at - b.at).slice(-HISTORY_LIMIT);
    return entries.length ? [[id, entries]] : [];
  }));
  return { version: HISTORY_VERSION, models };
}

export function appendHistoryEntry(history, configId, entry, limit = HISTORY_LIMIT) {
  const base = normalizeHistory(history);
  const clean = cleanEntry(entry);
  const id = String(configId ?? "");
  if (!clean || !id) return base;
  const entries = [...ownEntries(base.models, id), clean].slice(-Math.max(1, Math.floor(limit)));
  return { version: HISTORY_VERSION, models: { ...base.models, [id]: entries } };
}

/** Convert one finished model response into a compact history record. */
export function createHistoryEntry(result, config, { at = Date.now(), prompt = BENCHMARK.prompt } = {}) {
  if (!result || !config?.id) return null;
  const verdict = judgeResult(result, prompt);
  if (!STATE_SET.has(verdict.state)) return null;
  return cleanEntry({
    at,
    ...(benchmarkForPrompt(prompt)?.id !== BENCHMARK.id ? { benchmark: benchmarkForPrompt(prompt)?.id } : {}),
    state: verdict.state,
    answer: verdict.answer ?? (verdict.state === "unscored" ? excerpt(result.text) : null),
    note: verdict.state === "error" ? excerpt(result.error || result.notice, NOTE_LENGTH) : null,
    totalMs: result.totalMs,
    model: config.model,
    effort: config.reasoningEffort,
    host: historyHost(config.baseUrl),
    cacheProbe: result.cacheProbe,
    conversation: result.conversation,
  });
}

/**
 * Start history from results saved before history existed. Interrupted or failed rows are skipped,
 * because a restored snapshot cannot tell an API failure from a closed page.
 */
export function seedHistory(results, configs, { at = Date.now(), prompt = BENCHMARK.prompt } = {}) {
  const byId = new Map((Array.isArray(configs) ? configs : []).map((config) => [config.id, config]));
  let history = normalizeHistory(null);
  for (const result of Array.isArray(results) ? results : []) {
    const config = byId.get(result?.id);
    if (!config || result.loading || result.pending || result.error || result.notice) continue;
    const entry = createHistoryEntry(result, config, { at, prompt });
    if (entry && entry.state !== "error") history = appendHistoryEntry(history, config.id, entry);
  }
  return history;
}

/**
 * Only show the latest five records for the current model, effort, host and probe modes.
 * Rotating a key keeps the history; switching to another model, effort or relay starts a new one.
 */
export function entriesFor(history, config, { cacheProbe = false, conversation = false, benchmark = BENCHMARK.id } = {}) {
  if (!config?.id) return [];
  const model = String(config.model ?? "");
  const effort = String(config.reasoningEffort || "default");
  const host = historyHost(config.baseUrl);
  return ownEntries(history?.models, config.id).filter((entry) => (entry.benchmark || BENCHMARK.id) === benchmark && entry.model === model && entry.effort === effort && entry.host === host && (entry.cacheProbe === true) === (cacheProbe === true) && (entry.conversation === true) === (conversation === true)).slice(-HISTORY_WINDOW);
}

export function summarizeHistory(entries = []) {
  const summary = { total: 0, passed: 0, failed: 0, review: 0, incomplete: 0 };
  for (const entry of entries.slice(-HISTORY_WINDOW)) {
    summary.total += 1;
    if (entry.state === "correct") summary.passed += 1;
    else if (entry.state === "incorrect") summary.failed += 1;
    else if (entry.state === "unscored") summary.review += 1;
    else summary.incomplete += 1;
  }
  return summary;
}

/**
 * Timed answers from the latest five attempts, oldest to newest, plus their mean duration.
 * Exclude failed and empty requests after windowing; never backfill with older answers.
 */
export function timingSeries(entries = [], limit = HISTORY_WINDOW) {
  const recent = (Array.isArray(entries) ? entries : []).slice(-HISTORY_WINDOW);
  const points = recent.slice(-Math.max(1, Math.floor(limit))).filter((entry) => Number.isFinite(entry?.totalMs) && entry.totalMs >= 0 && entry.state !== "error" && entry.state !== "empty");
  const total = points.reduce((sum, entry) => sum + entry.totalMs, 0);
  return { points, average: points.length ? total / points.length : null, max: points.reduce((max, entry) => Math.max(max, entry.totalMs), 0) };
}

/** Fastest average first; items without a timed answer keep their relative order at the end. */
export function sortByAverageDuration(items = [], averageFor) {
  return items
    .map((item, index) => ({ item, index, average: averageFor(item) }))
    .sort((a, b) => {
      const aMissing = !Number.isFinite(a.average);
      const bMissing = !Number.isFinite(b.average);
      if (aMissing !== bMissing) return aMissing ? 1 : -1;
      return (aMissing ? 0 : a.average - b.average) || a.index - b.index;
    })
    .map(({ item }) => item);
}

/** A compact sentence such as "最近 5 次：正确 3 · 错误 1 · 未完成 1". */
export function describeHistory(entries = []) {
  const summary = summarizeHistory(entries);
  if (!summary.total) return "暂无答题历史";
  const parts = [`正确 ${summary.passed}`, `错误 ${summary.failed}`];
  if (summary.review) parts.push(`需核对 ${summary.review}`);
  if (summary.incomplete) parts.push(`未完成 ${summary.incomplete}`);
  return `最近 ${summary.total} 次：${parts.join(" · ")}`;
}

export function formatHistoryTime(at, now = Date.now()) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const daysAgo = Math.round((today.getTime() - day.getTime()) / DAY_MS);
  if (daysAgo === 0) return `今天 ${time}`;
  if (daysAgo === 1) return `昨天 ${time}`;
  const year = date.getFullYear() === today.getFullYear() ? "" : `${date.getFullYear()}/`;
  return `${year}${date.getMonth() + 1}/${date.getDate()} ${time}`;
}
