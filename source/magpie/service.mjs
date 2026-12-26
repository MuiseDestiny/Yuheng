import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { runAudit, validateAuditConfig } from "../src/audit.mjs";
import { runComparison, validateCompareInput } from "../src/compare.mjs";
import { normalizeAnthropicUsage, normalizeUsage } from "../src/core.mjs";
import { BENCHMARKS, SVG_BENCHMARK } from "../public/benchmark.js";
import { gatewayConfig } from "./gateway.mjs";
import { loadCatalog, scopedRequester } from "./catalog.mjs";
import { runFingerprint, referenceInfo } from "./fingerprint.mjs";
import { createPaper } from "./intelligence.js";
import { runIntelligence } from "./intelligence-runner.mjs";
import { readWidth, widthKey } from "./sidebar-width.js";
import { drawingSizeKey, readDrawingSize } from "./drawing-size.js";
import { providerMarks } from "./provider-marks.mjs";
import { createTimeline, redact } from "./timeline.mjs";
import { gatewayEvent } from "./audit.js";
import { promptKey, resolveTask, validatePrompts } from "./prompts.js";

const MAX_STATE = 12 * 1024 * 1024;
const localKeys = /^apicheck\.(?:benchmark|compareConfigs|selectedConfigs|compareResults|answerHistory|measurements|lastExperiment|lastAudit|auditRanking|fingerprints)\.v1$/;
const encoder = new TextEncoder();

// A keep-alive page can outlive the Bun listener. Only the last authenticated
// page can resume on a fresh listener. No bearer value is written to disk or
// returned in a CORS response. Opening a fresh page supersedes the handoff.
function pageHandoff(stateDir) {
  const file = join(stateDir, ".page-handoff");
  const lifetime = 12 * 60 * 60 * 1000;
  const digest = value => createHash("sha256").update(value).digest("hex");
  let active, writtenAt = 0, pending;
  return {
    async remember(ticket) {
      if (ticket === active && Date.now() - writtenAt < lifetime / 2) return;
      active = ticket;
      const write = async () => {
        const now = Date.now();
        await mkdir(stateDir, {recursive:true, mode:0o700});
        const tmp = file + "." + randomUUID();
        await writeFile(tmp, JSON.stringify({proof:digest(ticket), at:now}), {flag:"wx",mode:0o600});
        await rename(tmp,file);
        if (active === ticket) writtenAt = now;
      };
      // An unavailable handoff file must not prevent reading an existing
      // snapshot. A failed state write is still reported by /api/state itself.
      pending = (pending || Promise.resolve()).then(write).catch(error=>{
        console.warn("玉衡无法登记重连信息",error.code || "IO");
      });
      await pending;
    },
    async resume(ticket) {
      if (!ticket || ticket.length !== 36) return false;
      if (active) return active === ticket;
      try {
        const saved = JSON.parse(await readFile(file,"utf8"));
        const age = Date.now() - saved.at;
        if (!(age >= 0 && age < lifetime) || saved.proof !== digest(ticket)) return false;
        active ??= ticket;
        return active === ticket;
      } catch (error) {
        if (error.code !== "ENOENT") console.warn("玉衡无法读取重连信息",error.code || "INVALID");
        return false;
      }
    },
    accepts: ticket => Boolean(active && ticket === active),
  };
}

async function loadState(file) {
  try {
    const state = JSON.parse(await readFile(file, "utf8"));
    if (state && typeof state === "object" && !Array.isArray(state)) return state;
  } catch (error) {
    if (error.code === "ENOENT") return {};
  }
  throw new Error("无法读取本地记录，已保留原文件");
}

function serializedState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("无效的本地记录");
  for (const [key, value] of Object.entries(state)) {
    if (key === promptKey && typeof value === "string") {
      validatePrompts(JSON.parse(value));
      continue;
    }
    if (key === widthKey) {
      if (typeof value !== "string" || readWidth(value) === null) throw new Error("模型栏宽度无效");
      continue;
    }
    if (key === drawingSizeKey) {
      if (readDrawingSize(value) === null) throw new Error("绘图卡片尺寸无效");
      continue;
    }
    if (!localKeys.test(key) || typeof value !== "string") throw new Error("不支持的本地记录");
    if (key === "apicheck.compareConfigs.v1") {
      const configs = JSON.parse(value);
      if (!Array.isArray(configs) || configs.some(c => "apiKey" in c || "baseUrl" in c)) throw new Error("不能保存接口凭据");
    }
  }
  const text = JSON.stringify(state);
  if (Buffer.byteLength(text) > MAX_STATE) throw new Error("本地记录超过 12 MB，请先导出并清除本轮结果");
  return text;
}

// The shared web runner infers the SVG output limit by matching the original
// prompt. For edited tasks keep that limit attached to the selected tab.
function taskRequester(request, task, prompt) {
  if (!task || (task === SVG_BENCHMARK) === (prompt === SVG_BENCHMARK.prompt)) return request;
  return (url,options) => {
    const body = { ...options.body };
    const limit = task === SVG_BENCHMARK ? 32768 : 2048;
    for (const field of ["max_output_tokens","max_completion_tokens","max_tokens"]) {
      if (Object.hasOwn(body,field)) body[field] = Math.max(limit, (body.thinking?.budget_tokens || 0) + 1024);
    }
    return request(url,{ ...options,body });
  };
}

function streamEvents(run, input, requester, signal, history) {
  const controller = new AbortController();
  const combined = AbortSignal.any([signal, controller.signal]);
  let saved;
  const finish = error => saved ??= history?.finish(combined.aborted, error);
  const stop = () => finish();
  return new ReadableStream({
    async start(sink) {
      const send = event => {
        if (!combined.aborted) sink.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      const emit = event => {
        if (combined.aborted) return;
        if (event.type === "answer" && event.response.error) event.response.error = redact(event.response.error);
        history?.capture(event);
        if ((event.type === "result" || (event.type === "start" && event.questions)) && history) event.runId = history.id;
        if (event.type === "answer" && history) return history.checkpoint().then(()=>send(event));
        send(event);
      };
      combined.addEventListener("abort", stop, { once:true });
      let failure;
      try {
        combined.throwIfAborted();
        await run(input, emit, requester, combined);
      } catch (error) {
        failure = error;
        emit({ type:"error", message:error.message.slice(0,400) });
      } finally {
        combined.removeEventListener("abort", stop);
        await finish(failure);
        if (!controller.signal.aborted) sink.close();
        controller.abort();
      }
    },
    cancel() { controller.abort(); return saved; },
  });
}

export function createService({ port, uiDir, stateDir, downloads, requester, markPaths }) {
  const session = randomUUID();
  const handoff = pageHandoff(stateDir);
  const host = `127.0.0.1:${port}`;
  const origin = `http://${host}`;
  const file = join(stateDir, "state.json");
  const timeline = createTimeline(stateDir, () => loadState(file));
  const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };
  const cors = { ...headers, "access-control-allow-origin": "null", "access-control-allow-headers": "content-type, x-apicheck", "access-control-allow-methods": "GET, POST, OPTIONS" };
  const reply = (data, status = 200) => Response.json(data, { status, headers: cors });
  const types = { js: "text/javascript", css: "text/css", woff2: "font/woff2", ttf: "font/ttf", woff: "font/woff" };
  let catalog = new Set(), bindings = new Map();
  const modelConfig = (config, routes) => {
    const pinned = typeof config?.id === "string" && config.id.startsWith("acct-");
    if (pinned) {
      const account = routes.get(config.id);
      if (!account || account.model !== config.model) throw new Error("指定账号已变化或与模型不匹配，请刷新后重新选择");
    } else if (!catalog.has(config?.model)) throw new Error("模型不在当前网关列表中，请刷新模型");
    if (!["auto", "responses", "chat-completions", "anthropic"].includes(config.wire)) throw new Error("不支持此网关协议");
    return { ...config, ...gatewayConfig, baseUrl:gatewayConfig.baseUrl + (pinned ? "/" + config.id : "") };
  };
  return async function handle(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const source = request.headers.get("origin");
    if (request.headers.get("host") !== host || (source && source !== "null" && source !== origin)) {
      return new Response(null, { status: 403 });
    }
    if (request.method === "GET" && path === "/") {
      // Opaque-origin WebKit frames need explicit sources, even for their own assets.
      // This document alone carries the random API ticket. Never opt it into CORS.
      const page = await readFile(join(uiDir, "index.html"), "utf8");
      return new Response(page.replace("__SESSION__", session), { headers: {
        ...headers, "content-type": "text/html; charset=utf-8",
        "content-security-policy": `default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors wails://localhost; connect-src ${origin}; script-src ${origin}; style-src ${origin} 'unsafe-inline'; img-src data:; font-src ${origin}`,
      } });
    }
    if (request.method === "GET" && /^\/(?:[\w-]+\.(?:js|css)|vendor\/katex\/(?:katex.min.css|fonts\/[\w-]+\.(?:woff2?|ttf)))$/.test(path)) {
      try {
        return new Response(await readFile(join(uiDir, path)), { headers: { ...cors, "content-type": types[path.split(".").pop()] } });
      } catch { return new Response(null, { status: 404 }); }
    }
    if (!path.startsWith("/api/")) return new Response(null, { status: 404 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const ticket = request.headers.get("x-apicheck");
    if (request.method === "POST" && path === "/api/resume") {
      if (ticket === session || await handoff.resume(ticket)) return reply({ok:true});
      return reply({error:"无法恢复此页面的会话"},403);
    }
    if (ticket !== session && !handoff.accepts(ticket)) {
      return reply({code:"session_expired",error:"页面已过期，请重新打开玉衡"},403);
    }
    try {
      if (request.method === "GET" && path === "/api/health") return reply({ ok: true, service: "玉衡" });
      if (request.method === "GET" && path === "/api/reference") {
        const {date,count} = await referenceInfo();
        return reply({date,count});
      }
      if (request.method === "GET" && path === "/api/ranking") return reply(await timeline.ranking(url.searchParams.get("kind")));
      if (request.method === "GET" && path === "/api/timeline") {
        const id = url.searchParams.get("id");
        return reply(id ? await timeline.detail(id) : await timeline.list(url.searchParams.get("before"),url.searchParams.get("kind")));
      }
      if (request.method === "GET" && path === "/api/state") {
        const state = await loadState(file);
        await handoff.remember(ticket);
        // Import once before the UI can replace its previous snapshots. Timeline
        // errors are shown in the history section without blocking the workbench.
        await timeline.importPrevious(state);
        return reply(state);
      }
      if (request.method !== "POST") return reply({ error: "请求方法无效" }, 405);
      if (path === "/api/models") {
        const next = new Map();
        const result = await loadCatalog(requester, request.signal, next);
        if (markPaths) result.icons = await providerMarks(result.directory, markPaths);
        catalog = new Set(result.directory.filter(row => !row.pinOnly).map(row => row.id));
        bindings = next;
        return reply(result);
      }
      const raw = await request.text();
      if (Buffer.byteLength(raw) > (["/api/state", "/api/export"].includes(path) ? MAX_STATE : 1048576)) {
        return reply({ error: "请求内容过大" }, 413);
      }
      const body = JSON.parse(raw);
      if (path === "/api/drawing-rating") return reply(await timeline.rateDrawing(body));
      if (path === "/api/state") {
        if (ticket !== session && !handoff.accepts(ticket)) return reply({error:"页面已由新会话接管"},403);
        const text = serializedState(body);
        await handoff.remember(ticket);
        await mkdir(stateDir, { recursive: true, mode: 0o700 });
        const temp = file + "." + randomUUID();
        await writeFile(temp, text, { flag: "wx", mode: 0o600 });
        await rename(temp, file);
        return reply({ ok: true });
      }
      if (path === "/api/export") {
        if (!["audit", "compare", "intelligence"].includes(body.kind) || !body.report || typeof body.report !== "object") throw new Error("无效的报告");
        const filename = `玉衡-${body.kind}-${Date.now()}.json`;
        await writeFile(join(downloads, filename), JSON.stringify(body.report, null, 2), { flag: "wx", mode: 0o600 });
        return reply({ filename });
      }
      const audit = path === "/api/audit";
      const fingerprint = path === "/api/fingerprint";
      const intelligence = path === "/api/intelligence";
      if (!audit && !fingerprint && !intelligence && path !== "/api/compare") return reply({ error: "找不到接口" }, 404);
      const task = path === "/api/compare" ? resolveTask(body) : null;
      if (task) body.prompt = body.prompt.trim();
      const targets = audit ? [body] : body.configs;
      if (!Array.isArray(targets) || !targets.length || targets.length > 8) throw new Error("请选择 1 至 8 个测试目标");
      const routes = new Map();
      const pins = targets.filter(c => String(c?.id).startsWith("acct-"));
      if (pins.length) {
        const previous = bindings;
        await loadCatalog(requester, request.signal, routes);
        for (const {id} of pins) {
          const current = routes.get(id);
          if (!current || previous.get(id)?.pin !== current.pin || previous.get(id)?.enabled !== current.enabled) {
            throw new Error("指定账号不可用或状态已变化，请刷新后重新选择");
          }
        }
      }
      const configs = targets.map(c => modelConfig(c, routes));
      const requestTarget = taskRequester(scopedRequester(requester, routes), task, body.prompt);
      if (intelligence) {
        let questions;
        if (body.paperId !== undefined) {
          const previous = await timeline.detail(body.paperId);
          if (previous.kind !== "intelligence") throw new Error("无法读取原试卷");
          questions = previous.questions;
        } else questions = createPaper(body.size);
        const input = {questions, configs:validateCompareInput({configs,prompt:questions[0].prompt}).configs};
        const history = await timeline.begin("intelligence",input.configs,{questions},routes);
        return new Response(streamEvents(runIntelligence,input,requestTarget,request.signal,history), {
          headers: { ...cors, "content-type": "application/x-ndjson; charset=utf-8" },
        });
      }
      let input = audit ? configs[0] : { ...body, configs };
      const validated = audit ? [{ ...validateAuditConfig(input), id:input.id }]
        : validateCompareInput(fingerprint ? {prompt:BENCHMARKS[0].prompt,configs} : input).configs;
      if (fingerprint) {
        const pins = [...routes.values()].map(route=>route.pin).filter(Boolean);
        input = { configs:validated, sanitizeError(message) {
          for (const pin of new Set(pins.flatMap(pin=>[pin,encodeURIComponent(pin)]))) {
            message = message.replaceAll(pin,"[已隐藏]");
          }
          return redact(message)
            .replace(/\b(?:x-api-key|api[_ -]?key|x-magpie-account)\s*["']?\s*[:=]\s*["']?[^\s"',;]+/gi,"[已隐藏]")
            .slice(0,4096);
        } };
      }
      const kind = audit ? "audit" : fingerprint ? "fingerprint" : task === SVG_BENCHMARK ? "pelican" : "candy";
      const history = await timeline.begin(kind, validated, body, routes);
      const run = audit ? (input,emit,request,signal) => {
        // Measure the same first successful probe as the audit latency check.
        let measured = false;
        return runAudit(input, event => emit(gatewayEvent(event)), async (url,options) => {
          const response = await request(url,options);
          if (!measured && response.ok && response.json && options.method === "POST") {
            const normalize = input.wire === "anthropic" ? normalizeAnthropicUsage : normalizeUsage;
            history?.baseline(response.totalMs,normalize(response.json.usage));
            measured = true;
          }
          return response;
        },signal);
      } : fingerprint ? runFingerprint : runComparison;
      return new Response(streamEvents(run, input, requestTarget, request.signal, history), {
        headers: { ...cors, "content-type": "application/x-ndjson; charset=utf-8" },
      });
    } catch (error) {
      const message = error.code || error instanceof SyntaxError || error instanceof TypeError
        ? "操作失败，请检查本地文件权限和 Magpie 网关连接" : error.message;
      return reply({ error: message.slice(0, 300) }, 400);
    }
  };
}
