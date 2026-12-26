import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BENCHMARK, SVG_BENCHMARK } from "../public/benchmark.js";
import { buildRanking, rankingEntries } from "./ranking.mjs";
import { fingerprintTone } from "./fingerprint-match.js";
import { gatewayOrigin, gatewayRequester } from "./gateway.mjs";
import { createService } from "./service.mjs";
import { loadCatalog } from "./catalog.mjs";
import { providerMarks } from "./provider-marks.mjs";
import { createTimeline } from "./timeline.mjs";
import { createPaper, gradeAnswer, intelligenceScore } from "./intelligence.js";
import { gatewayReport } from "./audit.js";
import { outputSpeed } from "./speed.js";
import { AUDIT_CHECKS } from "../public/audit-view.js";
import { computeSummary } from "../src/core.mjs";

test("provider icons use only listed local files and fall back when the cache is missing",async()=>{
  const dir = await mkdtemp(join(tmpdir(),"hengzhi-icons-"));
  const paths = {stateFile:join(dir,"state.json"),iconsDir:dir,bundledDir:dir};
  const providers = ["alpha","beta","auto","invalid","link","remote","oversize","codex"].map(provider=>({provider,routing:provider==="auto"}));
  await writeFile(join(dir,"codex-color.svg"),"codex");
  const fallback = await providerMarks(providers,paths);
  assert.deepEqual(Object.keys(fallback),["codex"]);
  const file="0123456789abcdef.png";
  await writeFile(join(dir,file),"local");
  await symlink(join(dir,file),join(dir,"abcdef0123456789.png"));
  await writeFile(join(dir,"abcdef0123456780.png"),Buffer.alloc(1024*1024+1));
  const rows = [
    {id:"alpha",icon:"file:"+file}, {id:"auto",icon:"file:"+file}, {id:"not-in-catalog",icon:"file:"+file},
    {id:"beta",icon:"file:./"+file}, {id:"invalid",icon:"file:missing.svg"},
    {id:"link",icon:"file:abcdef0123456789.png"}, {id:"remote",icon:"https://example.org/logo.png"},
    {id:"oversize",icon:"file:abcdef0123456780.png"}
  ];
  await writeFile(paths.stateFile,JSON.stringify({providers:{providers:rows}}));
  const icons=await providerMarks(providers,paths);
  assert.deepEqual(Object.keys(icons).sort(),["alpha","codex"]);
  assert.equal(icons.alpha,"data:image/png;base64," + Buffer.from("local").toString("base64"));
  assert.equal(icons.codex,fallback.codex);
});

const model = "alpha/demo";
const config = { id: "unit", model, wire: "responses" };
const comparison = { prompt: BENCHMARK.prompt, configs: [config] };

async function fixture(transport, accounts = []) {
  const dir = await mkdtemp(join(tmpdir(), "apicheck-magpie-"));
  await writeFile(join(dir, "index.html"), "__SESSION__");
  const handle = createService({
    port: 4397, uiDir: dir, stateDir: dir, downloads: dir,
    requester: gatewayRequester("127.0.0.1:3425", async (url, init) => {
      assert.equal(new URL(url).origin, "http://127.0.0.1:3425");
      if (url.endsWith("/models")) return Response.json({ data: [{ id: model }] });
      if (url.endsWith("/v1/magpie/accounts?models=1")) return Response.json({ data:accounts });
      return transport(url, init);
    }),
  });
  let session;
  const call = (path, body, headers, signal) => handle(new Request("http://127.0.0.1:4397/" + path, {
    method: body ? "POST" : "GET", signal, body: body && JSON.stringify(body),
    headers: { host: "127.0.0.1:4397", origin: "null", ...(session && { "x-apicheck": session }), ...headers },
  }));
  const page = await call("");
  assert.equal(page.headers.has("access-control-allow-origin"), false);
  session = await page.text();
  const catalog = await (await call("api/models", {})).json();
  if (!accounts.length) assert.deepEqual(catalog, {
    models: [model], directory: [{id:model,provider:"alpha",source:"alpha",routing:false,accounts:[]}],
  });
  return { call, dir, catalog };
}

test("groups by source, matches active and inactive accounts by exact model, and returns only safe labels", async () => {
  const requester = gatewayRequester("127.0.0.1:3425", async (url, init) => {
    if (url.endsWith("/v1/models")) return Response.json({data:[
      {id:"alpha/demo",magpie_label:"Demo · 甲组"}, {id:"alpha/org/other"}, {id:"beta/demo"}, {id:"auto/demo"},
    ]});
    assert.equal(url,"http://127.0.0.1:3425/v1/magpie/accounts?models=1");
    assert.equal(init.method,"GET");
    return Response.json({data:[
      {provider:"alpha",kind:"account",label:"tester@example.org",id:"private-id",pin:"private-pin",on:true,models:["demo","demo"]},
      {provider:"alpha",kind:"account",label:"停用",on:false,models:["demo"]},
      {provider:"alpha",kind:"key",label:"备用",on:true,models:["alpha/demo"]},
      {provider:"alpha",kind:"key",label:"仅限其他",on:true,models:["org/other"]},
      {provider:"beta",kind:"key",label:"sk-REDACT",id:"private-key-fingerprint",on:true,models:["demo"]},
      {provider:"auto",kind:"key",label:"忽略",on:true,models:["demo"]},
    ]});
  });
  const actual = await loadCatalog(requester);
  assert.equal(actual.directory[0].source,"甲组");
  const keyTag = actual.directory[2].accounts[0].label;
  assert.match(keyTag,/^密钥 #[A-F0-9]{6}$/);
  assert.equal((await loadCatalog(requester)).directory[2].accounts[0].label,keyTag);
  assert.deepEqual(actual.directory.map(row => row.accounts.map(a=>a.label)),[["t•••er@example.org","停用","备用"],["仅限其他"],[keyTag],[]]);
  assert.equal(actual.directory[3].routing,true);
  assert.equal(actual.directory[0].accounts[1].enabled,false);
  assert.doesNotMatch(JSON.stringify(actual),/tester@|private-|sk-REDACT|忽略/);
});

test("account read failures keep the same model catalog and never infer a binding", async () => {
  for (const response of [() => Response.json({}, {status:403}), () => {throw new Error("unavailable");}]) {
    const {models,directory} = await loadCatalog(gatewayRequester("127.0.0.1:3425", url =>
      url.endsWith("/models") ? Response.json({data:[{id:model}]}) : response()));
    assert.deepEqual(models,[model]);
    assert.deepEqual(directory[0].accounts,[]);
  }
});

test("limits calls to the configured local gateway and known models", async () => {
  for (const url of ["https://example.org", "http://127.0.0.1:8080@web.example.org", "10.0.0.2:80", "localhost:80/path"]) {
    assert.throws(() => gatewayOrigin(url));
  }
  let count = 0;
  const { call } = await fixture(() => { count++; });
  for (const headers of [{ origin: "https://example.org" }, { host: "other.org" }, { "x-apicheck": "wrong" }]) {
    assert.equal((await call("api/compare", comparison, headers)).status, 403);
  }
  assert.equal((await call("api/audit", { ...config, model: "unknown" })).status, 400);
  assert.equal((await call("api/compare", { ...comparison, prompt: "custom" })).status, 400);
  assert.equal(count, 0);
});

test("streams split UTF-8 and final usage through the local API, without client credentials", async () => {
  const { call } = await fixture((url, init) => {
    assert.match(url, /\/v1\/responses$/);
    assert.equal(init.headers.authorization, "Bearer magpie-apicheck");
    assert.equal(init.redirect, "error");
    const frames = new TextEncoder().encode('data: {"type":"response.output_text.delta","delta":"结果 21"}\n\ndata: {"type":"response.completed","response":{"object":"response","id":"example","usage":{"total_tokens":42}}}\n\n');
    return new Response(new ReadableStream({ start(c) {
      for (const byte of frames) c.enqueue(Uint8Array.of(byte));
      c.close();
    } }), { headers: { "Content-Type": "text/event-stream" } });
  });
  const response = await call("api/compare", { ...comparison, configs: [{ ...config, baseUrl:"https://example.org", apiKey:"unused-input" }] });
  const events = (await response.text()).trim().split("\n").map(JSON.parse);
  assert.equal(events.find(e => e.type === "delta").result.textDelta, "结果 21");
  assert.equal(events.find(e => e.type === "result").result.usage.totalTokens, 42);
  assert.equal(events.at(-1).type, "complete");
});

test("cancel propagates to a live request and the next run is independent", async () => {
  let attempts = 0, stopped = false;
  const { call } = await fixture((url, init) => {
    if (attempts++) return Response.json({object:"response", id:"again", output_text:"21"});
    return new Promise((resolve, reject) => init.signal.addEventListener("abort", () => {
      stopped = true;
      reject(init.signal.reason);
    }, { once:true }));
  });
  const response = await call("api/compare", comparison);
  const reader = response.body.getReader();
  await reader.read();
  await reader.cancel();
  assert.ok(stopped);
  const past = await (await call("api/timeline")).json();
  assert.equal(past.items[0].stopped,true);
  assert.equal(past.pending,false);
  const retry = await call("api/compare", comparison);
  assert.match(await retry.text(), /"text":"21"/);
  assert.equal((await (await call("api/timeline")).json()).count,2);
});

test("runs 14 checks with a gateway fixture including the deliberate invalid alias", async () => {
  let invalid = 0;
  const { call } = await fixture((url, init) => {
    if (init.headers.authorization.includes(".apicheck-invalid-")) {
      invalid++;
      assert.doesNotMatch(init.headers.authorization, /^Bearer magpie(-[\w.@:-]+)?$/);
      return Response.json({ error: { message: "invalid" } }, {status:401});
    }
    const { input, stream } = JSON.parse(init.body);
    const answer = input.match(/exactly (\w+)/)?.[1] || "fixture";
    if (stream) return new Response("data: " + JSON.stringify({ type: "response.output_text.delta", delta: answer }) + "\n\n", { headers: { "content-type":"text/event-stream" } });
    return Response.json({ object:"response", id:"example", model, output_text:answer, usage:{input_tokens:100,output_tokens:8} });
  });
  const audit = await call("api/audit", config);
  const report = JSON.parse((await audit.text()).trim().split("\n").at(-1));
  assert.equal(report.type, "complete");
  assert.equal(report.checks.length, 14);
  const local = report.checks.find(c => c.id === "auth-boundary");
  assert.equal(local.status,"info");
  assert.equal(local.weight,0);
  assert.match(local.evidence,/HTTP 401/);
  assert.equal(report.checks.find(c => c.id === "streaming").status, "pass");
  assert.equal(invalid, 1);
  const {items} = await (await call("api/timeline")).json();
  assert.equal(items[0].targets[0].score,report.summary.overallScore);
  const saved = await (await call("api/timeline?id="+items[0].id)).json();
  assert.equal(saved.targets[0].checks.length,14);
  const ranking = await (await call("api/ranking?kind=audit")).json();
  assert.equal(ranking.current[0].tokens,108);
  assert.ok(Number.isFinite(ranking.current[0].ms));
  assert.equal(Math.round(ranking.current[0].quality),report.summary.overallScore);
  assert.deepEqual(ranking.history,ranking.current);
  assert.doesNotMatch(JSON.stringify(saved),/magpie\.local|via-host|Bearer |apiKey|baseUrl/);
});

test("a saved sidebar width must be a bounded pixel value and can be reset", async () => {
  const { call } = await fixture();
  const key = "apicheck.sidebarWidth.v1";
  for (const width of ["192","342","480"]) {
    assert.equal((await call("api/state",{[key]:width})).status,200);
  }
  for (const width of ["191","481","240.5","240px",null,350]) {
    assert.equal((await call("api/state",{[key]:width})).status,400);
  }
  assert.deepEqual(await (await call("api/state")).json(),{[key]:"480"});
  assert.equal((await call("api/state",{})).status,200);
  assert.deepEqual(await (await call("api/state")).json(),{});
});

test("a new listener can resume only the last authenticated page and never returns a bearer value", async () => {
  const dir = await mkdtemp(join(tmpdir(),"apicheck-resume-"));
  await writeFile(join(dir,"index.html"),"__SESSION__");
  const start = () => createService({port:4397,uiDir:dir,stateDir:dir});
  const call = (handle,path,ticket,origin="null")=>handle(new Request("http://127.0.0.1:4397/"+path,{
    method:path==="api/resume" ? "POST" : "GET",
    headers:{host:"127.0.0.1:4397",origin,...(ticket && {"x-apicheck":ticket})},
  }));
  const first = start();
  const previous = await (await call(first,"")).text();
  assert.equal((await call(first,"api/state",previous)).status,200);
  const file = join(dir,".page-handoff");
  const grant = await readFile(file,"utf8");
  assert.equal((await stat(file)).mode & 0o777,0o600);
  assert.ok(!grant.includes(previous));
  const second = start();
  assert.equal((await call(second,"api/state",previous)).status,403);
  assert.equal((await call(second,"api/resume",previous,"https://example.org")).status,403);
  assert.equal((await call(second,"api/resume","x".repeat(36))).status,403);
  assert.deepEqual(await (await call(second,"api/resume",previous)).json(),{ok:true});
  assert.equal((await call(second,"api/state",previous)).status,200);
  const next = await (await call(second,"")).text();
  assert.ok(previous!==next);
  assert.equal((await call(second,"api/state",next)).status,200);
  assert.equal((await call(second,"api/resume",previous)).status,403);
  assert.equal((await call(second,"api/state",previous)).status,403);
  await writeFile(file,JSON.stringify({...JSON.parse(grant),at:1}));
  assert.equal((await call(start(),"api/resume",previous)).status,403);
});

test("writes private state, rejects credentials and keeps the previous file", async () => {
  const { call, dir } = await fixture();
  const state = { "apicheck.compareConfigs.v1": JSON.stringify([config]) };
  assert.equal((await call("api/state", state)).status, 200);
  assert.equal((await stat(join(dir, "state.json"))).mode & 0o777, 0o600);
  assert.equal((await call("api/state", { "apicheck.compareConfigs.v1": '[{"apiKey":"no"}]' })).status, 400);
  assert.deepEqual(await (await call("api/state")).json(), state);
  const { filename } = await (await call("api/export", {kind:"audit",report:{ checks:[] }})).json();
  assert.deepEqual(JSON.parse(await readFile(join(dir,filename),"utf8")), {checks:[]});
});

import { numericFixture } from "./fixture.mjs";
const targets = () => [
  { provider:"alpha", id:"one", label:"一", on:false, kind:"account", pin:"test+一", models:["demo","paused-only"] },
  { provider:"alpha", id:"two", label:"二", on:true, kind:"account", pin:"test+二", models:["demo"] },
];
async function events(response) {
  assert.equal(response.status,200);
  return (await response.text()).trim().split("\n").map(JSON.parse);
}

test("a paused target and active target stay isolated from automatic routing, including retries and audit", async () => {
  const accounts = targets(), sent = [];
  const {call,catalog} = await fixture((url,init)=>{
    sent.push([url,init.headers["x-magpie-account"]]);
    return Response.json({object:"response",id:"demo",output_text:"21"});
  },accounts);
  const [paused,active] = catalog.directory[0].accounts;
  assert.equal(catalog.directory[1].pinOnly,true);
  assert.doesNotMatch(JSON.stringify(catalog),/test\+|pin":/);
  const pinned = {...config,id:paused.ref};
  const batch = await events(await call("api/compare",{...comparison,configs:[pinned,{...config,id:active.ref},config]}));
  assert.equal(batch.filter(e=>e.type==="result" && e.result.text==="21").length,3);
  assert.deepEqual(sent.splice(0).map(([url,header])=>{
    assert.equal(url,"http://127.0.0.1:3425/v1/responses"); return header;
  }),[encodeURIComponent("test+一"),encodeURIComponent("test+二"),undefined]);
  await events(await call("api/audit",pinned));
  assert.ok(sent.length >= 9 && sent.every(([,header])=>header === encodeURIComponent("test+一")));
  sent.length = 0;
  assert.equal((await call("api/audit",{...config,model:"alpha/paused-only"})).status,400);
  assert.equal((await call("api/audit",{...pinned,model:"alpha/paused-only"})).status,400);
  accounts[0].on = true;
  assert.equal((await call("api/audit",pinned)).status,400);
  accounts.length = 0;
  assert.equal((await call("api/compare",{...comparison,configs:[pinned]})).status,400);
  assert.equal(sent.length,0);
});

test("real local detector scores 3 samples, partial runs omit probability, interrupted streams never rank", async () => {
  const calls = [];
  const {call,catalog} = await fixture((url, init) => {
    calls.push(init.headers["x-magpie-account"]);
    const count = calls.length;
    if (count>=7) return new Response('data: {"type":"response.output_text.delta","delta":"'+numericFixture()+'"}\n',{headers:{"content-type":"text/event-stream"}});
    return Response.json({object:"response", id:"mock",output_text:count===6?"1, 2":numericFixture(),usage:{total_tokens:count*100}});
  },targets());
  const ref = catalog.directory[0].accounts[0].ref;
  const run = async()=>events(await call("api/fingerprint",{configs:[{...config,id:ref}]}));
  const all = await run();
  assert.equal(all[0].count,84);
  assert.equal(all.at(-1).type,"complete");
  const full = all.find(e=>e.type==="rating").result;
  assert.equal(full.decision,"scored");
  assert.equal(full.candidates.length,all[0].count);
  assert.equal(full.completeRanking,true);
  assert.equal(new Set(full.candidates.map(c => c.model)).size,84);
  assert.equal(full.used,3);
  assert.ok(full.candidates[0].probability >= 0 && full.candidates[0].probability <= 1);
  assert.doesNotMatch(JSON.stringify(all),/test\+|output_text|prompt|pin":/);
  const partial = (await run()).find(e=>e.type==="rating").result;
  assert.equal(partial.decision,"partial");
  assert.equal(partial.candidates.length,84);
  assert.ok(partial.candidates.every(r=>r.probability===null));
  const failed = (await run()).find(e=>e.type==="rating").result;
  assert.equal(failed.decision,"unscorable");
  assert.equal(failed.candidates.length,0);
  assert.equal(calls.length,9);
  assert.deepEqual(failed.samples.map(s=>s.error),Array(3).fill("输出流未完整结束"));
  assert.ok(calls.every(header=>header===encodeURIComponent("test+一")));
  const {items} = await (await call("api/timeline")).json();
  assert.equal(items.length,3);
  const saved = await (await call("api/timeline?id="+items.find(r=>r.targets[0].state==="scored").id)).json();
  assert.equal(saved.targets[0].candidates.length,84);
  assert.equal(saved.targets[0].samples.length,3);
  assert.equal(saved.targets[0].usage.totalTokens,600);
  const ranking = await (await call("api/ranking?kind=fingerprint")).json();
  assert.equal(ranking.current[0].account,ref);
  assert.equal(ranking.current[0].score,0);
  assert.equal(ranking.history[0].count,3);
  assert.equal(ranking.history[0].tokens,1050);
  assert.equal(JSON.stringify(saved).includes(numericFixture()),false);
  assert.doesNotMatch(JSON.stringify(saved),/test\+|output_text|prompt|pin":/);
});

test("fingerprints start every target and sample together and keep out-of-order replies on their routes",async()=>{
  const started = Promise.withResolvers();
  const pending = [];
  const {call,catalog} = await fixture((url,init)=>{
    const reply = Promise.withResolvers();
    const prompt = JSON.parse(init.body).input[0].content;
    pending.push({pin:init.headers["x-magpie-account"],prompt,reply});
    started.resolve();
    return reply.promise;
  },targets());
  const configs = [...catalog.directory[0].accounts.map(account=>({...config,id:account.ref})),config];
  const response = await call("api/fingerprint",{configs});
  await started.promise;
  assert.equal(pending.length,9,"all nine requests start before any reply");
  const groups = [encodeURIComponent("test+一"),encodeURIComponent("test+二"),undefined]
    .map(pin=>pending.filter(request=>request.pin===pin));
  const questions = groups[0].map(entry=>entry.prompt);
  assert.equal(new Set(questions).size,3);
  for (const group of groups) assert.deepEqual(group.map(entry=>entry.prompt),questions);

  // Finish the last target first. A failed first sample leaves two usable replies.
  const numbers = numericFixture().split(",");
  for (const route of [2,1,0]) {
    for (const index of [2,0,1]) {
      const count = 260 + route*10 + index;
      const reply = route===1 && index===0 ? Response.json({error:{message:
        "配额已耗尽\n请检查模型权限 Bearer sk-fixture-secret test+二 " + encodeURIComponent("test+二")}}, {status:429})
        : Response.json({object:"response",id:"mock",output_text:numbers.slice(0,count).join(",")});
      groups[route][index].reply.resolve(reply);
      await new Promise(resolve=>setImmediate(resolve));
    }
  }
  const stream = await events(response);
  const ratings = stream.filter(event=>event.type==="rating").map(event=>event.result);
  assert.equal(stream.at(-1).type,"complete");
  assert.deepEqual(ratings.map(r=>r.id),configs.map(c=>c.id).reverse());
  assert.deepEqual(ratings.map(r=>r.used),[3,2,3]);
  assert.equal(ratings[1].samples[0].error,"网关返回 HTTP 429");
  assert.equal(ratings[1].samples[0].detail,"配额已耗尽\n请检查模型权限 [已隐藏] [已隐藏] [已隐藏]");
  assert.equal(ratings[1].decision,"partial");
  const counts = [[260,261,262],[0,271,272],[280,281,282]];
  assert.deepEqual(ratings.map(r=>r.samples.map(s=>s.count)).reverse(),counts);
  const {items} = await (await call("api/timeline")).json();
  const saved = await (await call("api/timeline?id="+items[0].id)).json();
  assert.deepEqual(saved.targets.map(target=>target.samples.map(s=>s.count)),counts);
  assert.equal(saved.targets[1].samples[0].detail,ratings[1].samples[0].detail);
});

test("stopping fingerprints cancels every in-flight sample on every target",async()=>{
  const started=Promise.withResolvers();
  const signals=[];
  const {call}=await fixture((url,init)=>{
    signals.push(init.signal);
    started.resolve();
    return new Promise((resolve,reject)=>init.signal.addEventListener("abort",()=>reject(init.signal.reason),{once:true}));
  });
  const configs=Array.from({length:8},(_,index)=>({...config,id:"target-"+index}));
  const response=await call("api/fingerprint",{configs});
  await started.promise;
  await response.body.cancel();
  assert.equal(signals.length,24);
  assert.ok(signals.every(signal=>signal.aborted));
  const {items} = await (await call("api/timeline")).json();
  assert.equal(items[0].kind,"fingerprint");
  assert.ok(items[0].stopped);
});

test("one timeline entry per round, including failures, without configs, account pins or duplicate state imports", async () => {
  let requests = 0;
  const {call, dir, catalog} = await fixture(() => {
    if (++requests === 2) return Response.json({error:{message:"invalid sk-testexample"}},{status:401});
    return Response.json({object:"response",id:"ok",output_text:"answer 21"});
  },targets());
  const pinned = {...config,id:catalog.directory[0].accounts[0].ref,reasoningEffort:"high",apiKey:"discarded",baseUrl:"https://unused"};
  const list = async suffix => (await call("api/timeline" + suffix)).json();
  assert.equal((await call("api/timeline",null,{"x-apicheck":"wrong"})).status,403);
  assert.equal((await call("api/timeline?id=../state")).status,400);
  assert.equal((await list("")).count,0);
  await events(await call("api/compare",{ ...comparison, configs:[pinned,config], round:1, rounds:3 }));
  const {items} = await list("");
  assert.equal(items.length,1);
  assert.equal(items[0].rounds,3);
  assert.equal(items[0].targets.length,2);
  assert.equal(items[0].targets[0].paused,true);
  assert.equal(items[0].targets[1].state,"error");
  assert.doesNotMatch(JSON.stringify(items),/answer 21/);
  const detail = await list("?id=" + items[0].id);
  assert.equal(detail.targets[0].text,"answer 21");
  assert.equal(detail.targets[0].effort,"high");
  assert.match(detail.targets[1].note,/HTTP 401/);
  assert.doesNotMatch(JSON.stringify(detail),/discarded|baseUrl|apiKey|test\+|sk-test|via-host|https:|pin":/);
  assert.equal((await stat(join(dir,"timeline",detail.id+".json"))).mode & 0o777,0o600);
  await call("api/state",{});
  assert.equal((await list("")).count,1);
  assert.equal(requests,2);
});

test("legacy import is atomic, reconciles snapshots with excerpts and doesn't repeat after restart",async()=>{
  const dir = await mkdtemp(join(tmpdir(),"hengzhi-import-"));
  const at = Date.now()-30*86400000;
  const state = {
    "apicheck.answerHistory.v1":JSON.stringify({version:1,models:{unit:[
      {at:at-100,model,state:"incorrect",answer:"13",totalMs:100},
      {at:at+1,model,state:"correct",answer:"21",totalMs:200},
    ]}}),
    "apicheck.measurements.v1":JSON.stringify({version:1,entries:[{configId:"unit",id:"m",model,at,totalMs:200,verdict:"correct"}]}),
    "apicheck.compareResults.v1":JSON.stringify({version:1,savedAt:at+5,prompt:BENCHMARK.prompt,results:[
      {...config,text:"full answer 21",measurementId:"m",totalMs:200}, {...config,id:"idle",pending:true}
    ]}),
  };
  const timeline = createTimeline(dir, async()=>state);
  const [first,second] = await Promise.all([timeline.list(),timeline.list()]);
  assert.deepEqual(first,second);
  assert.equal(first.count,2);
  const latest = await timeline.detail(first.items[0].id);
  assert.equal(latest.targets[0].text,"full answer 21");
  assert.equal(latest.compact,false);
  assert.equal(first.items[1].compact,true);
  const restarted = createTimeline(dir,async()=>assert.fail("must not import again"));
  assert.deepEqual(await restarted.list(),first);
});

test("history cursor stays stable while newer results arrive, broken entries are isolated",async()=>{
  const dir = await mkdtemp(join(tmpdir(),"hengzhi-scroll-"));
  const entries = Array.from({length:36},(_,i)=>({at:Date.now()-5000+i,model,state:"correct",answer:"21"}));
  const timeline = createTimeline(dir,async()=>({"apicheck.answerHistory.v1":JSON.stringify({version:1,models:{unit:entries}})}));
  const first = await timeline.list();
  assert.equal(first.count,36);
  assert.equal((await timeline.ranking("candy")).history[0].count,36);
  assert.equal(first.more,true);
  const live = await timeline.begin("candy",[config],{},new Map());
  assert.equal((await timeline.list()).pending,true);
  live.capture({type:"delta",result:{id:config.id,textDelta:"partial answer"}});
  await live.finish(true);
  const second = await timeline.list(first.items.at(-1).id);
  const third = await timeline.list(second.items.at(-1).id);
  assert.equal(third.more,false);
  assert.deepEqual([...first.items,...second.items,...third.items].map(item=>item.at),entries.map(e=>e.at).reverse());
  const now = await timeline.list();
  assert.equal(now.count,37);
  assert.equal((await timeline.detail(now.items[0].id)).targets[0].text,"partial answer");
  await writeFile(join(dir,"timeline",now.items[0].id+".json"),"{");
  const recovered = await createTimeline(dir,async()=>({})).list();
  assert.equal(recovered.items[0].unreadable,true);
  assert.equal(recovered.items[1].targets[0].state,"correct");
  const rank = await createTimeline(dir,async()=>({})).ranking("candy");
  assert.equal(rank.skipped,1);
  assert.equal(rank.history[0].count,36);
});

test("only a pre-masked Magpie key label is shown to distinguish credentials", async () => {
  const rows = ["sk-x…abcd", "sk-y...wxyz", "sk-never-raw", "sk-x…waytoolong"].map((label,i)=>({
    kind:"key",id:"opaque-"+i,provider:"alpha",label,pin:"test-"+i,on:true,models:["demo"],
  }));
  const { catalog } = await fixture(()=>{},rows);
  const labels = catalog.directory[0].accounts.map(entry=>entry.label);
  assert.deepEqual(labels.slice(0,2),["sk-x…abcd","sk-y...wxyz"]);
  assert.ok(labels.slice(2).every(s=>/^密钥 #[A-F0-9]{6}$/.test(s)));
});

test("an accepted Magpie loopback alias is not an upstream failure and other risk signals survive",()=>{
  const checks = AUDIT_CHECKS.map(c=>({...c,status:"pass",risk:0,quality:1}));
  Object.assign(checks.find(c=>c.id==="auth-boundary"),{status:"fail",evidence:"HTTP 200",quality:0,risk:35});
  const prior = {summary:computeSummary(checks),checks};
  const graded = gatewayReport(prior);
  assert.equal(prior.summary.overallScore,92);
  assert.equal(prior.summary.riskScore,35);
  assert.equal(graded.summary.overallScore,100);
  assert.equal(graded.summary.rawOverallScore,92);
  assert.equal(graded.summary.totalScoreWeight,92);
  assert.equal(graded.summary.riskScore,0);
  assert.equal(graded.summary.scoreDeductions.length,0);
  assert.equal(gatewayReport(graded),graded);
  Object.assign(checks.find(c=>c.id==="instruction"),{status:"fail",risk:35,quality:0});
  const actual = gatewayReport(prior);
  assert.equal(actual.summary.level,"high");
  assert.equal(actual.summary.overallScore,87);
  assert.equal(actual.summary.scoreDeductions[0].id,"instruction");
});

test("shows generation speed from reported output and distinguishes end-to-end averages",()=>{
  const result = {text:"21",usage:{output_tokens:770,input_tokens:1827},totalMs:23000,firstTokenMs:13000};
  assert.equal(outputSpeed(result).label,"输出 77 token/秒");
  assert.equal(outputSpeed({...result,firstTokenMs:null,totalMs:10000}).label,"全程均速 77 token/秒");
  assert.equal(outputSpeed({...result,usage:{total_tokens:770}}),null);
  assert.equal(outputSpeed({...result,error:"stopped"}),null);
  assert.equal(outputSpeed({...result,totalMs:0}),null);
  assert.equal(outputSpeed({...result,usage:{outputTokens:1000,reasoningTokens:230}}).label,"输出 77 token/秒");
  assert.equal(outputSpeed({...result,firstTokenMs:22998}).label,"全程均速 33 token/秒");
  assert.equal(outputSpeed({...result,text:""}),null);
});

test("edited prompts require an explicit known task and keep the correct per-wire output budget", async()=>{
  const sent = [];
  const {call} = await fixture((url,init)=>{
    sent.push(JSON.parse(init.body));
    return Response.json({object:"response",id:"mock",output_text:"21"});
  });
  const prompt = "测试自定义问题";
  for (const invalid of [{prompt,benchmark:"unknown"},{prompt:" ",benchmark:BENCHMARK.id},{prompt:"x".repeat(32001),benchmark:BENCHMARK.id}]) {
    assert.equal((await call("api/compare",{configs:[config],...invalid})).status,400);
  }
  assert.equal(sent.length,0);
  await events(await call("api/compare",{...comparison,prompt,benchmark:BENCHMARK.id}));
  assert.equal(sent[0].input,prompt);
  assert.equal(sent[0].max_output_tokens,2048);
  for (const wire of ["responses","chat-completions","anthropic"]) {
    await events(await call("api/compare",{configs:[{...config,wire}],prompt,benchmark:SVG_BENCHMARK.id}));
    const body=sent.at(-1);
    assert.equal(body.max_output_tokens ?? body.max_completion_tokens ?? body.max_tokens,32768);
    assert.ok(JSON.stringify(body).includes(prompt));
  }
  const page=async kind=>(await call("api/timeline?kind="+kind)).json();
  const candy=await page("candy");
  assert.equal(candy.count,1);
  assert.equal(candy.items[0].custom,true);
  assert.equal(candy.items[0].targets[0].state,"unscored");
  const rank = await (await call("api/ranking?kind=candy")).json();
  assert.equal(rank.current[0].label,"待核对");
  assert.deepEqual(rank.history,[]);
  assert.ok(!JSON.stringify(candy).includes(prompt));
  const history=(await call("api/timeline?id="+candy.items[0].id));
  assert.equal((await history.json()).prompt,prompt);
  assert.equal((await page("pelican")).count,3);
});

test("custom prompts validate local state and keep grading and export scoped to the selected tab", async()=>{
  const { createTasks, promptKey, taskExport, taskSummary, taskVerdict } = await import("./prompts.js");
  const {call}=await fixture();
  const state = {};
  const memory={getItem:key=>state[key],setItem:(key,value)=>{state[key]=value;}};
  const [candy,art]=createTasks(memory);
  const results=[{text:"21"},{text:""},{error:"failed"}];
  assert.equal(taskVerdict(results[0],candy).state,"correct");
  candy.setPrompt("自定义题");
  art.setPrompt(BENCHMARK.prompt);
  assert.equal(taskVerdict(results[0],art).label,"无完整 SVG");
  assert.equal(taskExport(results,art).expectedAnswer,null);
  const report=taskExport(results,candy);
  assert.equal(report.prompt,"自定义题");
  assert.equal(report.results[0].verdict,"unscored");
  assert.equal(report.expectedAnswer,null);
  assert.deepEqual(taskSummary(results,candy),{total:3,completed:3,unscored:1,correct:0,incorrect:0,errors:2});
  assert.equal((await call("api/state",state)).status,200);
  for (const text of ["","x".repeat(32001),null]) {
    const broken=JSON.parse(state[promptKey]);
    broken[candy.id].text=text;
    assert.equal((await call("api/state",{[promptKey]:JSON.stringify(broken)})).status,400);
  }
  const restored=await (await call("api/state")).json();
  assert.deepEqual(restored,state);
  const previousKey=candy.historyId;
  candy.setPrompt(candy.original);
  assert.notEqual(candy.historyId,previousKey);
  assert.equal(art.custom,true);
  assert.equal(taskVerdict(results[0],candy).state,"correct");
});

test("drawing ratings persist per image and account, reruns replace only their current route",async()=>{
  const svg = '<svg viewBox="0 0 10 10"><circle r="4"/></svg>';
  const {call,dir,catalog} = await fixture(()=>Response.json({object:"response",id:"draw",output_text:svg}),targets());
  const configs = catalog.directory[0].accounts.map(({ref})=>({...config,id:ref}));
  const draw = async (targets,retry=false) => {
    const stream = await events(await call("api/compare",{prompt:SVG_BENCHMARK.prompt,configs:targets,retry}));
    return stream.find(event=>event.type === "result").runId;
  };
  const board = async()=> (await call("api/ranking?kind=pelican")).json();
  const rate = (id,index,stars)=>call("api/drawing-rating",{id,index,stars});
  assert.equal((await call("api/ranking?kind=all")).status,400);
  assert.equal((await call("api/ranking?kind=pelican",null,{"x-apicheck":"wrong"})).status,403);
  const id = await draw(configs);
  const empty = await board();
  assert.equal(empty.current[0].score,null);
  assert.deepEqual(empty.current.map(r=>[r.account,r.total,r.score]),configs.map(c=>[c.id,1,null]));
  const oneRated = await rate(id,1,5);
  assert.equal(oneRated.status,200);
  assert.deepEqual((await board()).current.map(r=>[r.account,r.score,r.count]),[
    [configs[1].id,5,1],[configs[0].id,null,0],
  ]);
  assert.equal(empty.history.length,0);
  assert.doesNotMatch(JSON.stringify(empty),/test\+|paint|<svg|circle|reasoning|apiKey|pin"/);
  for (const invalid of [-1,6,3.5,"1",null]) assert.equal((await rate(id,0,invalid)).status,400);
  assert.equal((await rate(id,2,4)).status,400);
  assert.equal((await rate("../state",0,4)).status,400);
  const responses = await Promise.all([rate(id,0,5),rate(id,1,1)]);
  assert.deepEqual(responses.map(res=>res.status),[200,200]);
  assert.deepEqual((await board()).current.map(r=>[r.account,r.score]),[[configs[0].id,5],[configs[1].id,1]]);
  assert.equal((await rate(id,1,3)).status,200);
  const reopened = createTimeline(dir,async()=>assert.fail("existing timeline"));
  const saved = await reopened.detail(id);
  assert.deepEqual(saved.targets.map(t=>t.stars),[5,3]);
  assert.ok(saved.targets.every(t=>t.text===svg));
  assert.equal((await stat(join(dir,"timeline",id+".json"))).mode & 0o777,0o600);
  const restored = await reopened.ranking("pelican");
  assert.deepEqual(restored.history.map(r=>[r.account,r.score,r.count]),[
    [configs[0].id,5,1],[configs[1].id,3,1],
  ]);
  const retry = await draw([configs[0]],true);
  assert.notEqual(id,retry);
  assert.deepEqual((await board()).current.map(r=>[r.account,r.score]),[[configs[1].id,3],[configs[0].id,null]]);
  assert.equal((await rate(retry,0,1)).status,200);
  const updated = await board();
  assert.deepEqual(updated.current.map(r=>[r.account,r.score,r.total]),[[configs[1].id,3,1],[configs[0].id,1,1]]);
  assert.deepEqual(updated.history.map(r=>[r.account,r.score,r.count]),[[configs[0].id,3,2],[configs[1].id,3,1]]);
  assert.equal((await rate(id,1,0)).status,200);
  assert.equal((await board()).current[0].score,1);
  assert.deepEqual((await board()).history.map(r=>[r.account,r.count]),[[configs[0].id,2]]);
  await draw([configs[1]]);
  assert.equal((await board()).current[0].total,1);
  assert.equal((await board()).current[0].score,null);
  assert.equal((await board()).history[0].score,3);
});

test("rating a finished image while another is streaming survives the final flush and a failed second target",async()=>{
  const dir = await mkdtemp(join(tmpdir(),"yuheng-ratings-"));
  const timeline = createTimeline(dir,async()=>({}));
  const run = await timeline.begin("pelican",[config,{...config,id:"two",model:"beta/demo"}],{},new Map());
  const edit = index => timeline.rateDrawing({id:run.id,index,stars:4});
  await assert.rejects(edit(0),/没有可评分/);
  run.capture({type:"result",result:{id:config.id,text:"<svg></svg>"}});
  run.capture({type:"delta",result:{id:"two",textDelta:"<svg>"}});
  await edit(0);
  const first = await timeline.ranking("pelican");
  assert.equal(first.current[0].score,4);
  assert.equal(first.current[1].label,"测试中");
  const last = timeline.rateDrawing({id:run.id,index:0,stars:5});
  run.capture({type:"result",result:{id:"two",text:"<svg>",error:"incomplete"}});
  await Promise.all([last,run.finish(false)]);
  await assert.rejects(edit(1),/没有可评分/);
  const restored = await timeline.detail(run.id);
  assert.equal(restored.targets[0].stars,5);
  assert.equal(restored.targets[1].state,"error");
  assert.equal(restored.interrupted,undefined);
  assert.equal((await timeline.ranking("pelican")).history.length,1);
  const candy = await timeline.begin("candy",[config],{},new Map());
  candy.capture({type:"result",result:{id:config.id,text:"<svg></svg>"}});
  await candy.finish(false);
  await assert.rejects(timeline.rateDrawing({id:candy.id,index:0,stars:5}),/没有可评分/);
});

test("leaderboards use absolute scales, distinct providers, missing evidence and the requested model",()=>{
  const row = {state:"correct",totalMs:10000,usage:{totalTokens:1000}};
  const candy = rankingEntries({kind:"candy",targets:[
    {...row,model,account:"one"},{...row,model,account:"two",state:"incorrect"},
    {...row,model:"beta/demo"},{...row,model:"gamma/demo",state:"error"},
    {model:"delta/demo",state:"correct",totalMs:10000},{model:"other/model"},
  ]});
  const board = buildRanking("candy",[candy]);
  assert.deepEqual(board.current.map(r=>[r.model,r.score]),[
    ["delta/demo",88.9],[model,85],["beta/demo",85],[model,15],["gamma/demo",0],["other/model",null],
  ]);
  assert.equal(board.history.length,5);
  assert.deepEqual(board.current.filter(r=>r.model===model).map(r=>[r.account,r.quality]),[["one",100],["two",0]]);
  const audit = rankingEntries({kind:"audit",targets:[{model,summary:{overallScore:80},checks:[
    {id:"latency",evidence:"15 ms 首字节 · 5000 ms 完成"},{id:"usage",evidence:"400 输入 · 100 输出 · 5 推理"},
  ]}]});
  assert.equal(audit.targets[0].score,71);
  const fp = {model,used:3,state:"scored",totalMs:60000,usage:{totalTokens:6000},
    candidates:[{name:"different",probability:0.9},{model:"demo",name:"alias",probability:0.1}]};
  const fingerprint = rankingEntries({kind:"fingerprint",targets:[fp,{...fp,state:"partial",used:2},{...fp,state:"not_model"}]});
  assert.deepEqual(fingerprint.targets.map(t=>Math.round(t.score)),[67,60,0]);
});

test("fingerprint color requires three valid samples and an unambiguous in-library candidate",()=>{
  const options = {decision:"scored",used:3,model:"alpha/gpt-demo",candidates:[
    {name:"GPT-DEMO",probability:0.997},{name:"beta",probability:0.003},
  ]};
  assert.equal(fingerprintTone(options),"match");
  assert.equal(fingerprintTone({...options,model:"alpha/beta"}),"mismatch");
  assert.equal(fingerprintTone({...options,model:"alpha/beta-preview"}),"neutral");
  assert.equal(fingerprintTone({...options,decision:"partial",used:2}),"neutral");
  assert.equal(fingerprintTone({...options,candidates:[{name:"beta",probability:0.498},{name:"gpt-demo",probability:0.489}]}),"neutral");
});


test("intelligence papers are balanced, varied and graded against the complete answer",()=>{
  for (const size of [6,18,36]) {
    const questions = createPaper(size);
    assert.equal(questions.length,size);
    assert.equal(new Set(questions.map(q=>q.prompt)).size,size);
    assert.notDeepEqual(questions,createPaper(size));
    for (const q of questions) {
      assert.ok(gradeAnswer(q,q.answer));
      assert.ok(!gradeAnswer(q,"x"+q.answer));
      assert.ok(!gradeAnswer(q,""));
    }
    const answers = questions.map((q,i)=>({correct:i%2===0,ms:10,tokens:100}));
    const result = intelligenceScore(questions,answers);
    assert.deepEqual(result.axes.map(a=>a.total),Array(6).fill(size/6));
    assert.equal(result.score,50);
    assert.equal(result.tokens,size*100);
    answers[1].tokens = null;
    answers[1].ms = 80000;
    assert.equal(intelligenceScore(questions,answers).score,50);
    assert.equal(intelligenceScore(questions,answers).tokens,null);
    answers[1] = {error:"timeout"};
    assert.equal(intelligenceScore(questions,answers).score,null);
  }
  assert.equal(gradeAnswer({axis:5,answer:"A-b-C"},"A-B-C"),false);
  assert.equal(gradeAnswer({axis:2,answer:"1,2;3,4"},"１，２； ３，４"),true);
  assert.throws(()=>createPaper(24));
});

test("same paper across protocols and accounts, local grading, refresh, replay and failed routes",async()=>{
  const prompts = new Map();
  const solutions = new Map();
  const {call,catalog,dir} = await fixture((url,init)=>{
    const body = JSON.parse(init.body);
    const prompt = body.input || body.messages[0].content;
    const route = init.headers["x-magpie-account"] || "default";
    if (!prompts.has(route)) prompts.set(route,[]);
    prompts.get(route).push(prompt);
    const text = solutions.get(prompt) || "invalid";
    if (url.endsWith("/messages")) return Response.json({type:"message",content:[{type:"text",text}]});
    if (url.endsWith("/chat/completions")) return Response.json({choices:[{message:{role:"assistant",content:text}}]});
    return Response.json({object:"response",output_text:text});
  },targets());
  const [a,b] = catalog.directory[0].accounts;
  const configs = [config,{...config,id:a.ref,wire:"anthropic"},{...config,id:b.ref,wire:"chat-completions"}];
  const run = payload=>call("api/intelligence",{configs,size:36,...payload});
  assert.equal((await run({size:30})).status,400);
  assert.equal((await run({paperId:"not-a-run"})).status,400);
  assert.equal(prompts.size,0);
  const first = await events(await run({questions:[{prompt:"override"}]}));
  const {questions,runId} = first[0];
  assert.equal(questions.length,36);
  assert.equal(first.at(-1).type,"complete");
  assert.equal(first.filter(e=>e.type==="answer" && e.response.correct===false).length,108);
  assert.equal(prompts.size,3);
  for (const sent of prompts.values()) assert.deepEqual(sent,questions.map(q=>q.prompt));
  for (const q of questions) solutions.set(q.prompt,q.answer);
  const second = await events(await run({paperId:runId}));
  assert.deepEqual(second[0].questions,questions);
  assert.notEqual(second[0].runId,runId);
  assert.equal(second.filter(e=>e.type==="answer" && e.response.correct).length,108);
  const history = createTimeline(dir,async()=>({}));
  const saved = await history.detail(second[0].runId);
  assert.deepEqual(saved.questions,questions);
  assert.equal(saved.targets.length,3);
  assert.doesNotMatch(JSON.stringify(saved),/via-host|apiKey|baseUrl|"pin":|test\+/);
  const board = await history.ranking("intelligence");
  assert.deepEqual(board.current.map(row=>[row.account,row.score]),[[undefined,100],[a.ref,100],[b.ref,100]]);
  assert.deepEqual(board.history.map(row=>[row.account,row.score,row.count]),[[undefined,50,2],[a.ref,50,2],[b.ref,50,2]]);
  const {call:failed} = await fixture(()=>Response.json({error:{message:"via-host"}},{status:401}));
  const errors = await events(await failed("api/intelligence",{size:6,configs:[config]}));
  assert.equal(errors.filter(e=>e.response?.error).length,6);
  assert.doesNotMatch(JSON.stringify(errors),/via-host/);
  assert.deepEqual((await (await failed("api/ranking?kind=intelligence")).json()).history,[]);
});

test("intelligence answers survive a host restart before the run ends and cancellation stops further requests",async()=>{
  const started = Promise.withResolvers();
  let requests = 0, stopped = false;
  const {call,dir} = await fixture((url,init)=>{
    requests++;
    if (requests === 1) return Response.json({object:"response",output_text:"invalid"});
    started.resolve();
    return new Promise((resolve,reject)=>init.signal.addEventListener("abort",()=>{
      stopped = true;
      reject(init.signal.reason);
    },{once:true}));
  });
  const response = await call("api/intelligence",{size:18,configs:[config]});
  const reader = response.body.getReader();
  const {runId} = JSON.parse(new TextDecoder().decode((await reader.read()).value));
  await started.promise;
  const reopened = await createTimeline(dir,async()=>({})).detail(runId);
  assert.ok(reopened.interrupted);
  assert.equal(reopened.targets[0].answers.length,1);
  assert.equal(reopened.targets[0].answers[0].text,"invalid");
  await reader.cancel();
  assert.equal(stopped,true);
  assert.equal(requests,2);
  const page = await (await call("api/timeline?kind=intelligence")).json();
  assert.equal(page.items[0].stopped,true);
  const record = await (await call("api/timeline?id="+page.items[0].id)).json();
  assert.equal(record.questions.length,18);
  assert.equal(record.targets[0].answers.length,1);
  assert.equal((await (await call("api/ranking?kind=intelligence")).json()).history.length,0);
});
