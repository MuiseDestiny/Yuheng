import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { BENCHMARK, SVG_BENCHMARK, benchmarkForPrompt } from "../public/benchmark.js";
import { taskVerdict } from "./prompts.js";
import { dimensions, levels, intelligenceScore } from "./intelligence.js";
import { normalizeHistory } from "../public/answer-history.js";
import { normalizeMeasurements } from "../public/measurement-store.js";
import { restoreResultSnapshot } from "../public/result-state.js";
import { sanitizeAuditCheck, sanitizeAuditSummary, normalizeAuditReport } from "../public/audit-view.js";
import { normalizeAuditRanking } from "../public/audit-ranking.js";
import { readUsage } from "../public/usage-metrics.js";
import { buildRanking, canRateDrawing, rankingEntries, rankingKinds } from "./ranking.mjs";

const pageSize = 16;
const validId = /^\d{13}-[a-f0-9-]{36}(?:-(candy|pelican|audit|intelligence|fingerprint))?$/;
const kindOf = benchmark => benchmark === SVG_BENCHMARK.id ? "pelican" : "candy";
export const redact = value => String(value || "").replace(/https:\/\/magpie\.local(?:\/acct-[a-f0-9]{24})?|via-host|Bearer\s+[\w.+-]+|sk-[\w.-]{8,}/gi, "[已隐藏]");

// Keep only the opaque local reference. Resolve the masked label from the current
// directory when viewing a record, never persist labels, pins or request configs.
function target(model, id, effort) {
  const account = /^acct-[a-f0-9]{24}$/.test(id) ? id : undefined;
  return { model, account, effort: ["none","low","medium","high","xhigh"].includes(effort) ? effort : undefined };
}

function comparison(result, task, conversation) {
  const verdict = taskVerdict({ ...result, conversation }, task);
  return {
    state:verdict.state, label:verdict.label, text:result.text, reasoning:result.reasoningText,
    note:redact(result.notice || result.error), totalMs:result.totalMs, firstTokenMs:result.firstTokenMs,
    usage:readUsage(result.usage), wire:result.wire,
  };
}

function fingerprint(result) {
  const candidates = (result.candidates || []).map(({name, model, probability}) => ({name, model, probability}));
  const samples = (result.samples || []).map(({expected,count,error,detail,ms}) => ({expected,count,error,detail,ms}));
  const counts = result.samples?.map(sample=>sample.tokens);
  const usage = counts?.length === 3 && counts.every(n=>Number.isSafeInteger(n) && n > 0)
    ? {totalTokens:counts.reduce((sum,n)=>sum+n,0)} : undefined;
  return { state:result.decision, totalMs:result.elapsed, used:result.used, candidates, samples,
    usage, completeRanking:result.completeRanking === true, bankDate:result.bankDate };
}

// Import only retained evidence. Older snapshots, short answer history and
// measurements can describe the same response, so enrich one entry in place.
export function legacyRuns(state) {
  const get = name => JSON.parse(state["apicheck." + name + ".v1"] || "null");
  const runs = [];
  function add(at, kind, entry, compact = false) {
    if (!entry.model || !Number.isFinite(at) || at <= 0) return;
    const run = { at, kind, compact, targets:[entry] };
    runs.push(run);
    return run;
  }
  const byConfig = new Map();
  for (const [id, entries] of Object.entries(normalizeHistory(get("answerHistory")).models)) {
    const list = [];
    for (const item of entries) {
      const { model, effort, at, benchmark, state, answer, note, totalMs, conversation, cacheProbe } = item;
      const run = add(at, kindOf(benchmark), { ...target(model,id,effort), state, answer, note, totalMs }, true);
      if (run) list.push(Object.assign(run, { conversation, cacheProbe }));
    }
    byConfig.set(id, list.reverse());
  }
  const measurements = new Map();
  for (const item of normalizeMeasurements(get("measurements")).entries.reverse()) {
    const { configId, at, model, verdict:state, totalMs, round, cacheProbe, conversation } = item;
    const found = byConfig.get(configId)?.find(r => r.kind === "candy" && !r.targets[0].usage
      && Math.abs(r.at - at) < 1000 && r.targets[0].totalMs === totalMs && r.targets[0].state === state);
    const run = found || add(at, "candy", { ...target(model,configId), state, totalMs }, true);
    Object.assign(run, { round, cacheProbe, conversation });
    run.targets[0].usage = item.usage;
    measurements.set(item.id, run);
  }
  const snapshot = restoreResultSnapshot(get("compareResults"), { maxAgeMs:Infinity });
  const benchmark = benchmarkForPrompt(snapshot?.prompt);
  if (benchmark) for (const result of snapshot.results) {
    if (result.pending) continue;
    const kind = kindOf(benchmark.id);
    const detail = comparison(result, benchmark, result.conversation);
    const prior = measurements.get(result.measurementId) || byConfig.get(result.id)?.find(run =>
      run.kind === kind && run.targets[0].state === detail.state && run.targets[0].totalMs === result.totalMs);
    if (prior) {
      prior.compact = false;
      Object.assign(prior.targets[0], detail);
    } else add(snapshot.savedAt, kind, { ...target(result.model,result.id), ...detail });
  }
  const audit = normalizeAuditReport(get("lastAudit"));
  if (audit) add(Date.parse(audit.completedAt), "audit", {
    model:audit.target.model, summary:audit.summary, checks:audit.checks, wire:audit.target.wire,
  });
  for (const row of normalizeAuditRanking(get("auditRanking"))) {
    if (row.completedAt === audit?.completedAt) continue;
    add(Date.parse(row.completedAt), "audit", { model:row.model.replace(/ #[a-f0-9]{6}$/, ""), summary:{ overallScore:row.score } }, true);
  }
  for (const result of Object.values(get("fingerprints") || {})) {
    if (result?.decision) add(result.at, "fingerprint", { ...target(result.model,result.id), ...fingerprint(result) });
  }
  return runs;
}

function summary(run) {
  const { id, at, kind, round, rounds, conversation, compact, stopped, interrupted, error } = run;
  return { id, at, kind, round, rounds, conversation, compact, stopped, interrupted, error, custom:Boolean(run.prompt),
    size:run.questions?.length,
    targets:run.targets.map(({ model, account, paused, state, label, summary, candidates, answers }) => ({
      model, account, paused, state, label, score:summary?.overallScore, level:summary?.level, top:candidates?.[0],
      correct:answers?.filter(a=>a?.correct).length,
    })) };
}

function capture(run, configs) {
  const targets = new Map(configs.map((c,i) => [c.id, run.targets[i]]));
  const single = run.targets[0];
  return event => {
    const item = targets.get(event.result?.id ?? event.id);
    switch (event.type) {
      case "start":
        if (event.date) run.bankDate = event.date;
        break;
      case "answer": {
        item.answers[event.index] = event.response;
        if (item.answers.length === run.questions.length) {
          const {score} = intelligenceScore(run.questions,item.answers);
          item.state = score === null ? "error" : "scored";
        }
        break;
      }
      case "check": {
        const check = sanitizeAuditCheck(event.check, redact);
        if (check) (single.checks ??= []).push(check);
        break;
      }
      case "complete":
        if (run.kind === "audit") {
          single.summary = sanitizeAuditSummary(event.summary, redact);
          single.wire = event.wire;
          single.checks = event.checks.map(c => sanitizeAuditCheck(c, redact)).filter(Boolean);
        }
        break;
      case "sample":
        (item.samples ??= [])[event.index] = { count:event.count, expected:event.expected, state:event.state };
        break;
      case "rating":
        Object.assign(item, fingerprint(event.result), { bankDate:run.bankDate });
        break;
      case "timing":
        item.firstTokenMs = event.result.firstTokenMs;
        break;
      case "delta":
        item.text = (item.text || "") + (event.result.textDelta || "");
        item.reasoning = (item.reasoning || "") + (event.result.reasoningDelta || "");
        break;
      case "result": {
        const base = run.kind === "pelican" ? SVG_BENCHMARK : BENCHMARK;
        Object.assign(item, comparison(event.result, {id:base.id,prompt:run.prompt || base.prompt}, run.conversation));
        break;
      }
    }
  };
}

// One private atomic file per request (one round for a multi-round comparison).
// No unbounded history in the 12 MiB workspace snapshot or in initial page data.
export function createTimeline(stateDir, readState) {
  const dir = join(stateDir, "timeline");
  const active = new Map();
  const cache = new Map();
  const scores = new Map();
  const writes = new Map();
  let preparing, warning = "";
  const path = id => join(dir, id + ".json");
  const makeId = (at,kind) => String(at).padStart(13,"0") + "-" + randomUUID() + "-" + kind;
  const write = (file,run) => writeFile(file, JSON.stringify(run), {flag:"wx", mode:0o600});

  async function initialize(state) {
    try { if ((await stat(dir)).isDirectory()) return; }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    const runs = legacyRuns(state ?? await readState());
    await mkdir(stateDir, { recursive:true, mode:0o700 });
    const temp = await mkdtemp(join(stateDir,".timeline-"));
    for (const run of runs) {
      run.id = makeId(run.at,run.kind);
      await write(join(temp,run.id + ".json"), run);
    }
    await rename(temp, dir);
  }
  function prepare(state) {
    return preparing ??= initialize(state).catch(error => { preparing = null; throw error; });
  }
  async function importPrevious(state) {
    try { await prepare(state); }
    catch { warning = "上次的记录导入失败，请检查本机存储空间和权限。"; }
  }
  async function detail(id) {
    if (typeof id !== "string" || !validId.test(id) || active.has(id)) throw new Error("测试记录不可用");
    const run = JSON.parse(await readFile(path(id),"utf8"));
    if (run.id !== id || !Number.isFinite(run.at) || !rankingKinds.includes(run.kind)
      || !Array.isArray(run.targets) || !run.targets.length || run.targets.some(t => typeof t?.model !== "string" || !t.model)) throw new Error("测试记录格式无效");
    if (run.kind === "intelligence" && (!Array.isArray(run.questions) || !levels.has(run.questions.length)
      || run.questions.some((q,i)=>q?.axis !== i % dimensions.length || typeof q.prompt !== "string" || !q.prompt || typeof q.answer !== "string")
      || run.targets.some(t=>!Array.isArray(t.answers) || t.answers.length > run.questions.length))) throw new Error("智力测试记录格式无效");
    return run;
  }
  const legacyKinds = new Map();
  async function runIds(kind, includeActive = false) {
    await prepare();
    const ids = [];
    for (const file of await readdir(dir)) {
      if (!file.endsWith(".json")) continue;
      const id = file.slice(0,-5), match = validId.exec(id);
      if (!match || (!includeActive && active.has(id))) continue;
      if (kind && !match[1] && !legacyKinds.has(id)) {
        try { legacyKinds.set(id,(await detail(id)).kind); }
        catch { warning = "部分旧记录无法读取。"; continue; }
      }
      if (!kind || kind === (match[1] || legacyKinds.get(id))) ids.push(id);
    }
    return ids.sort().reverse();
  }
  async function list(before,kind) {
    const ids = await runIds(kind);
    const page = before ? ids.filter(id => id < before) : ids;
    const items = [];
    for (const id of page.slice(0, pageSize)) {
      try {
        const entry = cache.get(id) || summary(await detail(id));
        cache.set(id,entry);
        if (cache.size > 128) cache.delete(cache.keys().next().value);
        items.push(entry);
      } catch {
        items.push({ id, at:Number(id.slice(0,13)), unreadable:true });
      }
    }
    return { items, count:ids.length, more:page.length > pageSize, pending:active.size > 0, warning };
  }
  async function ranking(kind) {
    if (!rankingKinds.includes(kind)) throw new Error("请选择测试类型");
    const runs = [];
    let skipped = 0;
    for (const id of await runIds(kind,true)) {
      const live = active.get(id);
      if (live) {
        runs.push(rankingEntries({...live,pending:true}));
        continue;
      }
      // Cache only summaries. Share in-flight reads and discard stale entries
      // on an edit, even if another ranking request is still loading.
      if (!scores.has(id)) scores.set(id,detail(id).then(rankingEntries));
      try { runs.push(await scores.get(id)); }
      catch { scores.delete(id); skipped++; }
    }
    return {...buildRanking(kind,runs),skipped};
  }
  // Different drawings in the same batch share a file. Serialize edits with
  // the final stream flush so a late result can never erase a saved star.
  async function serialize(id, operation) {
    const next = (writes.get(id) || Promise.resolve()).then(operation,operation);
    writes.set(id,next);
    try { return await next; }
    finally { if (writes.get(id) === next) writes.delete(id); }
  }
  async function replace(run) {
    const file = path(run.id);
    const temp = file + "." + randomUUID() + ".tmp";
    await write(temp,run);
    await rename(temp,file);
    cache.delete(run.id);
    scores.delete(run.id);
  }
  async function rateDrawing({id,index,stars}) {
    if (typeof id !== "string" || !validId.test(id) || !Number.isInteger(index) || index < 0
        || !Number.isInteger(stars) || stars < 0 || stars > 5) throw new Error("绘图评分无效");
    return serialize(id,async()=>{
      const live = active.get(id);
      const run = live || await detail(id);
      const item = run.targets[index];
      if (run.kind !== "pelican" || !item || !canRateDrawing(item)) throw new Error("没有可评分的绘图");
      const previous = item.stars;
      if (stars) item.stars = stars;
      else delete item.stars;
      try { await replace(live ? {...run,interrupted:true} : run); }
      catch (error) { item.stars = previous; throw error; }
      return {stars};
    });
  }
  async function begin(kind, configs, body, routes) {
    const at = Date.now();
    const run = { id:makeId(at,kind), at, kind, targets:configs.map(({model,id,reasoningEffort,wire,temperature}) => ({
      ...target(model,id,reasoningEffort), paused:routes.get(id)?.enabled === false, wire, temperature,
    })) };
    if (kind === "intelligence") {
      run.questions = body.questions;
      for (const item of run.targets) item.answers = [];
    }
    if (kind === "candy" || kind === "pelican") {
      const base = kind === "pelican" ? SVG_BENCHMARK : BENCHMARK;
      if (body.prompt && body.prompt !== base.prompt) run.prompt = body.prompt;
      if (Number.isInteger(body.rounds) && body.rounds > 1 && body.rounds <= 10 && Number.isInteger(body.round)
          && body.round > 0 && body.round <= body.rounds) Object.assign(run, {round:body.round, rounds:body.rounds});
      run.cacheProbe = body.cacheProbe === true;
      run.conversation = body.conversation === true;
    }
    if (body.retry === true && configs.length === 1 && kind !== "audit") run.retry = true;
    active.set(run.id,run);
    const file = path(run.id);
    try {
      await prepare();
      // A killed host leaves an interrupted entry, never a spurious success.
      await write(file, { ...run, interrupted:true });
    } catch {
      active.delete(run.id);
      warning = "测试记录未能写入，请检查本机存储空间和权限。";
      return null;
    }
    return {
      id:run.id,
      capture:capture(run,configs),
      async checkpoint() {
        await serialize(run.id,async()=>{
          try { await replace({...run,interrupted:true}); }
          catch { warning = "未能保存当前答题进度，请检查本机存储空间和权限。"; }
        });
      },
      baseline(totalMs,usage) {
        Object.assign(run.targets[0],{totalMs,usage:readUsage(usage)});
      },
      async finish(stopped, error) {
        await serialize(run.id,async()=>{
          try {
            if (stopped) run.stopped = true;
            else if (error) run.error = redact(error.message).slice(0,400);
            await replace(run);
          } catch {
            warning = "未能保存本次测试详情，请检查本机存储空间和权限。";
          } finally { active.delete(run.id); }
        });
      },
    };
  }
  return { importPrevious, begin, list, detail, ranking, rateDrawing };
}
