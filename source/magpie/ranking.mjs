import { createHash } from "node:crypto";
import { resultTokenCount } from "../public/benchmark.js";
import { extractSvgOutput } from "../public/svg-output.js";
import { gatewayReport } from "./audit.js";
import { requestedCandidate } from "./fingerprint-match.js";
import { intelligenceScore } from "./intelligence.js";

export const rankingKinds = ["pelican","candy","audit","intelligence","fingerprint"];

// Fixed reference points keep a result comparable across batches. At the
// reference value a measurement earns half of its available points.
export const benchmarks = {
  candy: { ms:10000, tokens:1000 },
  audit: { ms:5000, tokens:500 },
  fingerprint: { ms:60000, tokens:6000 },
};

export function canRateDrawing(item) {
  return item.state === "unscored" && Boolean(extractSvgOutput(item.text || item.answer));
}

function fingerprintQuality(item) {
  if (item.state === "unscorable" || item.state === "not_model") return {quality:0, weight:70};
  if (!["scored","partial"].includes(item.state) || !Number.isInteger(item.used)) return null;
  const valid = Math.min(3,Math.max(0,item.used)) / 3;
  const candidate = requestedCandidate(item.model,item.candidates);
  if (item.state === "scored" && Number.isFinite(candidate?.probability)) {
    return {quality:(50 * valid + 20 * candidate.probability) / 70, weight:70};
  }
  return {quality:valid, weight:50};
}

function qualityOf(run, item) {
  if (run.kind === "fingerprint") return fingerprintQuality(item);
  if (run.kind === "audit") {
    const summary = gatewayReport(item).summary;
    if (!Number.isFinite(summary?.overallScore) || summary.level === "incomplete") return null;
    return {quality:summary.overallScore / 100, weight:70};
  }
  if (run.prompt || run.conversation || !["correct","incorrect","error","empty"].includes(item.state)) return null;
  return {quality:item.state === "correct" ? 1 : 0, weight:70};
}

// Older audit snapshots retained the same baseline in the check evidence.
function auditBaseline(item) {
  const evidence = id => item.checks?.find(check=>check.id === id)?.evidence;
  const latency = /\b(\d+) ms 完成$/.exec(evidence("latency"));
  const usage = /^(\d+) 输入 · (\d+) 输出(?: ·|$)/.exec(evidence("usage"));
  return {
    ms:item.totalMs ?? (latency ? Number(latency[1]) : null),
    tokens:resultTokenCount(item.usage || {}) ?? (usage ? Number(usage[1]) + Number(usage[2]) : null),
  };
}

function evaluate(run, item) {
  if (run.kind === "intelligence") {
    const {score,averageMs,tokens} = intelligenceScore(run.questions,item.answers);
    if (score === null) return {label:run.pending && !item.state ? "测试中" : "未完成"};
    return {score,quality:score,ms:averageMs,tokens};
  }
  if (!item.state && !item.summary) return {label:run.pending ? "测试中" : "未完成"};
  if (run.kind === "pelican") {
    if (!canRateDrawing(item)) return {label:"未完成"};
    return Number.isInteger(item.stars) && item.stars >= 1 && item.stars <= 5
      ? {score:item.stars} : {label:"待评分"};
  }
  const measured = qualityOf(run,item);
  if (!measured) return {label:item.state === "unscored" || run.prompt ? "待核对" : "未完成"};
  const {quality,weight} = measured;
  const scale = benchmarks[run.kind];
  const {ms,tokens} = run.kind === "audit" ? auditBaseline(item)
    : {ms:item.totalMs, tokens:resultTokenCount(item.usage || {})};
  let points = quality * weight;
  let possible = weight;
  if (Number.isFinite(ms) && ms >= 0) {
    possible += 20;
    points += 20 * scale.ms / (scale.ms + ms);
  }
  if (Number.isSafeInteger(tokens) && tokens > 0) {
    possible += 10;
    points += 10 * scale.tokens / (scale.tokens + tokens);
  }
  const failed = ["empty","error","unscorable","not_model"].includes(item.state);
  return {score:failed ? 0 : 100 * points / possible, quality:quality * 100, ms, tokens:tokens || null};
}

// Keep only compact numeric facts in memory. Answers and SVG stay on disk.
export function rankingEntries(run) {
  return {
    retry:run.retry === true,
    prompt:run.prompt && createHash("sha256").update(run.prompt).digest("hex"),
    targets:run.targets.map((item,index)=>({
      model:item.model, account:item.account, id:run.id, index,
      ...evaluate(run,item),
    })),
  };
}

// Model IDs include the provider. A missing account denotes automatic allocation.
function targetKey(item) {
  return JSON.stringify([item.model,item.account]);
}

// Records arrive newest first. A single-card rerun supersedes only that
// route in the last batch. A new batch (even of one) resets the comparison.
export function buildRanking(kind, runs) {
  const current = new Map();
  for (const run of runs) {
    if (run.prompt !== runs[0].prompt) break;
    for (const item of run.targets) {
      const key = targetKey(item);
      if (!current.has(key)) current.set(key,item);
    }
    if (!run.retry) break;
  }
  const targets = [...current.values()];
  const drawings = kind === "pelican" ? targets.filter(t=>t.score || t.label === "待评分")
    .map(({id,index,model,account,score})=>({id,index,model,account,stars:score || 0})) : undefined;
  return {
    current:summarizeRanking(targets,false), history:summarizeRanking(runs.flatMap(run=>run.targets),true),
    drawings, benchmark:benchmarks[kind],
  };
}

function average(items,key) {
  const values = items.map(item=>item[key]).filter(Number.isFinite);
  if (!values.length) return null;
  return values.reduce((sum,n)=>sum+n,0) / values.length;
}

export function summarizeRanking(entries, historical) {
  const groups = new Map();
  for (const entry of entries) {
    if (historical && !Number.isFinite(entry.score)) continue;
    const key = targetKey(entry);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(entry);
  }
  const rows = [];
  for (const items of groups.values()) {
    const {model,account} = items[0];
    const rated = items.filter(item=>Number.isFinite(item.score));
    const score = average(rated,"score");
    rows.push({
      model, account, count:rated.length, total:items.length,
      score:score == null ? null : Math.round(score * 10) / 10,
      quality:average(rated,"quality"), ms:average(rated,"ms"), tokens:average(rated,"tokens"),
      label:items.find(item=>item.label === "待评分")?.label || items[0].label,
    });
  }
  return rows.sort((a,b)=>(b.score ?? -1) - (a.score ?? -1) || b.count - a.count || a.model.localeCompare(b.model));
}
