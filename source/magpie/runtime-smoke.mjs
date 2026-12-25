// Exercise the actual built entry in Magpie's Bun runtime using a loopback fixture.
import { numericFixture } from "./fixture.mjs";
import assert from "node:assert/strict";
import { BENCHMARK, SVG_BENCHMARK } from "../public/benchmark.js";
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir, tmpdir } from "node:os";
const model = "demo/model";
// Bun caches os.homedir() at process startup. Set HOME before the host starts,
// and fail closed before importing the bundle if the runtime ignores it.
if (!process.env.YUHENG_SMOKE_HOME) {
  const dir = await mkdtemp(join(tmpdir(), "apicheck-bun-"));
  const child = Bun.spawn([process.execPath, import.meta.path], {
    env:{ ...process.env, HOME:dir, YUHENG_SMOKE_HOME:dir }, stdout:"inherit", stderr:"inherit",
  });
  process.exit(await child.exited);
}
const dir = process.env.YUHENG_SMOKE_HOME;
assert.equal(homedir(), dir);
assert.ok(dir.startsWith(join(tmpdir(),"apicheck-bun-")));
for (const file of ["package.json","index.mjs","page","ui","references","provider-marks","licenses"]) {
  await cp(new URL("../../"+file,import.meta.url),join(dir,file),{recursive:true});
}
const manifest = JSON.parse(await readFile(join(dir,"package.json"),"utf8"));
assert.equal(manifest.name,"magpie-apicheck");
assert.equal(manifest.magpie.name,"玉衡");
assert.equal(manifest.magpie.page.title,"Yuheng");
assert.equal(manifest.magpie.page.titles.zh,"玉衡");
const png = await readFile(join(dir,manifest.magpie.page.icon));
assert.ok(png.equals(await readFile(new URL("../../page/icon.png",import.meta.url))));
assert.ok(manifest.magpie.icon === "data:image/png;base64," + png.toString("base64"));
const other = Bun.serve({
  hostname: "127.0.0.1", port:0,
  fetch() { return new Response('<meta name="apicheck-session" content="fixture">'); },
});
manifest.magpie.page.service.port = other.port;
await writeFile(join(dir,"package.json"),JSON.stringify(manifest));
const {default:plugin} = await import(join(dir,"index.mjs"));
let hang = false;
const stopped = Promise.withResolvers();
const received = Promise.withResolvers();
const mock = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    if (new URL(request.url).pathname === "/v1/models") return Response.json({data:[{id:model}]});
    if (new URL(request.url).pathname === "/v1/magpie/accounts") return Response.json({data:[{provider:"demo",kind:"key",pin:"paused",on:false,label:"测试",models:["model"]}]});
    if (request.headers.get("x-magpie-account")==="paused") return Response.json({object:"response",id:"fixture",output_text:numericFixture()});
    if ((await request.json()).input === SVG_BENCHMARK.prompt) {
      return Response.json({object:"response",id:"drawing",output_text:"<svg><circle r='5'/></svg>"});
    }
    if (hang) {
      received.resolve();
      request.signal.addEventListener("abort", () => stopped.resolve(true), {once:true});
      return stopped.promise.then(() => new Response(null, {status:499}));
    }
    return new Response('data: {"type":"response.output_text.delta","delta":"21"}\n\ndata: {"type":"response.completed","response":{"object":"response","id":"ok","usage":{"total_tokens":4}}}\n\n', { headers: {"content-type":"text/event-stream"} });
  },
});
process.env.MAGPIE_ADDR = "127.0.0.1:" + mock.port;
try {
  await plugin.server();
  await plugin.server();
  other.stop(true);
  await Bun.sleep(2300);
  const base = "http://127.0.0.1:" + manifest.magpie.page.service.port;
  const html = await (await fetch(base, { proxy: null })).text();
  const ticket = html.match(/name="apicheck-session" content="([^"]+)"/)?.[1];
  if (!ticket || ticket === "fixture") throw new Error("Missing session after handover");
  const post = (path, body, signal) => fetch(base + path, {
    method:"POST", proxy:null, signal, headers: { origin:"null", "x-apicheck":ticket, "content-type":"application/json" },
    body:JSON.stringify(body),
  });
  const {directory} = await (await post("/api/models",{})).json();
  const target = directory[0].accounts[0];
  assert.equal(target.enabled,false);
  const fingerprint = await post("/api/fingerprint",{configs:[{id:target.ref,model,wire:"responses"}]});
  const report = (await fingerprint.text()).trim().split("\n").map(JSON.parse).find(e=>e.type==="rating");
  assert.equal(report.result.decision,"scored");
  assert.equal(report.result.used,3);
  assert.equal(report.result.candidates.length,84);
  const body = {prompt:BENCHMARK.prompt,configs:[{id:"demo",model,wire:"responses"}]};
  hang = true;
  const controller = new AbortController();
  const first = post("/api/compare", body, controller.signal).then(r => r.text()).catch(e => e.name);
  await received.promise;
  controller.abort();
  assert.equal(await Promise.race([stopped.promise, Bun.sleep(1500).then(()=>false)]), true);
  await first;
  hang = false;
  const result = await post("/api/compare", body);
  const events = (await result.text()).trim().split("\n").map(JSON.parse);
  assert.equal(events.find(e=>e.type==="result").result.text,"21");
  assert.equal(events.at(-1).type,"complete");
  const list = async () => (await fetch(base + "/api/timeline",{proxy:null,headers:{"x-apicheck":ticket}})).json();
  let page = await list();
  for (let i=0; page.pending && i<20; i++) { await Bun.sleep(50); page = await list(); }
  assert.equal(page.count,3);
  assert.equal(page.items.filter(r=>r.stopped).length,1);
  assert.equal(page.items.find(r=>r.kind==="candy" && !r.stopped).targets[0].state,"correct");
  const board = async kind => (await fetch(base + "/api/ranking?kind=" + kind,{proxy:null,headers:{"x-apicheck":ticket}})).json();
  assert.equal((await board("candy")).history[0].count,1);
  assert.equal((await board("fingerprint")).history[0].count,1);
  const drawing = await post("/api/compare",{...body,prompt:SVG_BENCHMARK.prompt});
  const art = (await drawing.text()).trim().split("\n").map(JSON.parse).find(e=>e.type==="result");
  const rated = await post("/api/drawing-rating",{id:art.runId,index:0,stars:4});
  assert.equal(rated.status,200);
  assert.equal((await board("pelican")).history[0].score,4);
  const quiz = await post("/api/intelligence",{size:6,configs:body.configs});
  assert.equal(quiz.status,200);
  const quizEvents = (await quiz.text()).trim().split("\n").map(JSON.parse);
  assert.equal(quizEvents[0].questions.length,6);
  assert.equal(quizEvents.filter(e=>e.type==="answer" && !e.response.error).length,6);
  assert.equal(quizEvents.at(-1).type,"complete");
  assert.equal((await board("intelligence")).history[0].count,1);
  console.log("Bun entry, duplicate startup, models, cancellation, retry, SSE, timeline and ranking passed");
} finally {
  mock.stop(true);
}
