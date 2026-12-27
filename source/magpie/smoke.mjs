// Run with the locally available Playwright module after build.mjs.
// This isolated browser fixture makes no real model or network calls.
import { numericFixture } from "./fixture.mjs";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createService } from "./service.mjs";
import { createTimeline } from "./timeline.mjs";
import { createPaper } from "./intelligence.js";
import { BENCHMARK, SVG_BENCHMARK } from "../public/benchmark.js";
import { gatewayRequester } from "./gateway.mjs";
import { fileURLToPath } from "node:url";
const { chromium } = await import(process.argv[2] || "playwright");
const dir = await mkdtemp(join(tmpdir(), "apicheck-ui-"));
console.log(dir);
const fixtures = ["alpha/gpt-demo", "beta/claude-example", "gamma/gemini-demo", "group/long-model-name-for-overflow-test", "local/model-5", "demo/model-6", "demo/model-7", "demo/model-8", "demo/model-9"];
const fingerprints = [];
const benchmarkCalls = [];
const temperatures = [];
let waitForBenchmark, waitForIntelligence;
const intelligenceCalls = [];
let pausedPin = "paused";
let failureMessage;
const transport = async (address, init) => {
  if (address.endsWith("/models")) return Response.json({ data: fixtures.map(id => ({id})) });
  if (address.endsWith("/v1/magpie/accounts?models=1")) return Response.json({ data: [
    {provider:"alpha",kind:"account",pin:"primary",on:true,label:"alpha-test@example.org",models:["gpt-demo"]},
    {provider:"alpha",kind:"key",pin:pausedPin,on:false,label:"实验账号",models:["gpt-demo","extra-demo"]},
    {provider:"beta",kind:"key",pin:"beta",on:true,label:"研究组",models:["claude-example"]},
  ]});
  const body = JSON.parse(init.body);
  if (failureMessage) return Response.json({error:{message:failureMessage}},{status:404});
  if (!body.stream) return Response.json({ error: { message: "Mock unavailable" } }, { status: 401 });
  const prompt = body.input ?? body.messages?.[0].content;
  if (typeof prompt === "string" && /^(将 |有 |[0-9]+×|一台机器|初始数字串|给定 )/.test(prompt)) {
    intelligenceCalls.push({model:body.model,prompt});
    if (waitForIntelligence) await waitForIntelligence.promise;
    // Solve from the isolated fixture's local answer key, never from the outgoing payload.
    const files = await readdir(join(dir,"timeline"));
    const file = files.filter(f=>f.endsWith("-intelligence.json")).sort().at(-1);
    const {questions} = JSON.parse(await readFile(join(dir,"timeline",file),"utf8"));
    const question = questions.find(q=>q.prompt === prompt);
    const wrong = body.model === fixtures[0] ? [2,5] : [0,3,4];
    const text = wrong.includes(question.axis) ? "错答" : question.answer;
    const usage = {input_tokens:120,output_tokens:8,total_tokens:128};
    if (address.endsWith("/messages")) return Response.json({type:"message",content:[{type:"text",text}],usage});
    return Response.json({object:"response",id:"mock",output_text:text,usage});
  }
  if (Array.isArray(body.input)) fingerprints.push(init.headers["x-magpie-account"]);
  else {
    benchmarkCalls.push(body.model);
    temperatures.push(body.temperature);
    if (waitForBenchmark) await waitForBenchmark.promise;
  }
  const answer = Array.isArray(body.input) ? numericFixture() : JSON.stringify(body.input).includes("SVG") ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle fill="green" cx="50" cy="50" r="50"/></svg>' : "21";
  const events = [{type:"response.output_text.delta",delta:answer}, {type:"response.completed",response:{object:"response",id:"demo",output:[],usage:{input_tokens:400,output_tokens:5,total_tokens:405,input_tokens_details:{cached_tokens:200}}}}];
  if (answer === "21") {
    return new Response(new ReadableStream({
      async start(controller) {
        for (const event of events) {
          if (event.type === "response.completed") await new Promise(resolve=>setTimeout(resolve,140));
          controller.enqueue(new TextEncoder().encode("data: "+JSON.stringify(event)+"\n\n"));
        }
        controller.close();
      },
    }),{headers:{"content-type":"text/event-stream"}});
  }
  return new Response(events.map(e => "data: " + JSON.stringify(e) + "\n\n").join(""),{headers:{"content-type":"text/event-stream"}});
};
const uiDir = fileURLToPath(new URL("../../ui/",import.meta.url));
const markPaths = { stateFile:join(dir,"providers-state.json"), iconsDir:dir, bundledDir:join(uiDir,"../provider-marks") };
await writeFile(markPaths.stateFile,JSON.stringify({providers:{providers:[{id:"alpha",icon:"codex-color"}]}}));
const startService = () => createService({ port:4397, uiDir, downloads:dir, stateDir:dir, markPaths, requester:gatewayRequester("127.0.0.1:3456",transport) });
let service = startService();
const browser = await chromium.launch({ headless:true, ignoreDefaultArgs:["--hide-scrollbars"] });
const page = await browser.newPage({ viewport:{width:847,height:542} });
// route.fulfill buffers the response. Hold the fixture at a known intermediate
// sample count before delivering the real service's remaining NDJSON events.
await page.addInitScript(() => {
  const nativeFetch = window.fetch;
  const timer = window.setTimeout;
  window.setTimeout = (fn,ms,...args) => timer(fn,ms === 12000 ? 50 : ms===6000 && window.fastUndo ? 400 : ms,...args);
  window.fetch = async (url, init) => {
    if (url.pathname === "/api/reference" && window.failReference) {
      window.failReference = false;
      return Response.json({error:"参考库暂时不可用"},{status:503});
    }
    if (url.pathname === "/api/intelligence" && window.quizProgress) {
      const {configs} = JSON.parse(init.body);
      const questions = window.quizProgress;
      return new Response(new ReadableStream({
        start(controller) {
          const send = event=>controller.enqueue(new TextEncoder().encode(JSON.stringify(event)+"\n"));
          send({type:"start",questions});
          configs.forEach(({id},route)=>{
            const count = route === 0 ? 32 : 36;
            for (let index=0; index<count; index++) {
              const response = {correct:route !== 0 || index<26,ms:6670,tokens:3700,text:"答卷"};
              if (route===2 && index===0) response.error = "超时";
              send({type:"answer",id,index,response});
            }
          });
        },
      }));
    }
    if (url.pathname === "/api/intelligence" && window.pauseQuiz) {
      window.pauseQuiz = false;
      return new Promise((resolve,reject)=>init.signal.addEventListener("abort",()=>reject(init.signal.reason),{once:true}));
    }
    if (url.pathname==="/api/state" && init?.method==="POST" && window.failedSaves>0) {
      window.failedSaves--;
      throw new TypeError("Load failed");
    }
    if (url.pathname==="/api/compare" && window.lostResponse) {
      window.lostResponse = false;
      await nativeFetch(url,init);
      throw new TypeError("Load failed");
    }
    const res = await nativeFetch(url, init);
    if (url.pathname === "/api/compare" && res.ok && window.holdDrawing && JSON.parse(init.body).benchmark === window.holdDrawing) {
      const events = (await res.text()).trim().split("\n").map(JSON.parse);
      const target = events.find(e=>e.type==="result").result;
      return new Response(new ReadableStream({
        start(controller) {
          const send = event => controller.enqueue(new TextEncoder().encode(JSON.stringify(event)+"\n"));
          const push = delta => send({type:"delta",result:{id:target.id,...delta}});
          window.thinkDrawing = () => push({reasoningDelta:"Thinking"});
          window.startDrawing = () => push({textDelta:target.text.slice(0,42)});
          if (window.autoStartDrawing) window.startDrawing();
          window.continueDrawing = () => push({textDelta:target.text.slice(42,60)});
          window.completeSvg = () => push({textDelta:target.text.slice(60)});
          window.finishDrawing = () => {
            events.filter(e=>e.type!=="delta").forEach(send);
            window.holdDrawing=false;
            controller.close();
          };
        },
      }));
    }
    if (url.pathname !== "/api/fingerprint" || !res.ok || !window.holdSample) return res;
    const events = (await res.text()).trim().split("\n").map(JSON.parse);
    const id = events.find(e=>e.type === "sample").id;
    const firstFinished = events.findIndex(e=>e.type === "sample" && e.state !== "running");
    return new Response(new ReadableStream({
      start(controller) {
        const send = event => controller.enqueue(new TextEncoder().encode(JSON.stringify(event)+"\n"));
        events.slice(0,firstFinished).forEach(send);
        window.emitCount = count => send({type:"sample",id,index:0,count,expected:318,state:"running"});
        window.emitCount(242);
        window.failSample = () => controller.error(new Error("采样连接中断"));
        window.releaseSample = () => {
          events.slice(firstFinished).forEach(send);
          controller.close();
        };
      },
    }));
  };
});
page.setDefaultTimeout(4000);
const errors = [];
page.on("pageerror",e=>errors.push(e.message));
page.on("console",m=>{if(m.type()==="error") errors.push(m.text().split(" at ")[0].slice(0,180))});
const base = "http://127.0.0.1:4397";
await page.route("**/*",async route => {
  const r=route.request(), url=new URL(r.url());
  if(url.origin==="http://localhost:3456") return route.fulfill({contentType:"text/html",body:`<style>body{margin:0}iframe{width:100%;height:100%;border:none}</style><iframe sandbox="allow-scripts" src="${base}/?theme=${url.searchParams.get("theme")}"></iframe>`});
  if(url.origin!==base) { errors.push("Unexpected external request"); return route.abort(); }
  if (url.pathname === "/api/compare") {
    const data = r.postDataJSON();
    assert.ok(data.configs.every(config=>config.wire === "auto"));
    if ("retry" in data) {
      assert.equal(data.retry,true);
      assert.equal(data.configs.length,1);
    }
    assert.deepEqual(Object.keys(data).sort(),["benchmark","configs","prompt",...(data.retry ? ["retry"] : [])]);
    assert.equal(data.benchmark,await frame.locator("#modeCandy").isChecked() ? BENCHMARK.id : SVG_BENCHMARK.id);
    assert.equal(data.prompt,await frame.locator("#benchmarkPrompt").textContent());
  }
  const response=await service(new Request(r.url(),{headers:{...r.headers(),host:url.host},method:r.method(),body:r.postDataBuffer()}));
  if (response.status === 404) errors.push("Missing resource " + url.pathname);
  const headers=Object.fromEntries(response.headers);
  if(headers["content-security-policy"]) headers["content-security-policy"]=headers["content-security-policy"].replace("wails://localhost","http://localhost:3456");
  return route.fulfill({status:response.status, headers,body:Buffer.from(await response.arrayBuffer())});
});
const frame=page.frameLocator("iframe");
const $=selector=>frame.locator(selector);
// Run the packaged entry with Magpie's scripts-only sandbox. A 204 navigation
// keeps the old document alive, like a failed handoff in desktop WebKit.
async function checkLauncher() {
  const launcher = await browser.newPage();
  launcher.setDefaultTimeout(5000);
  const host = "http://localhost:3456";
  const entry = host + "/page/";
  const policy = "sandbox allow-scripts; default-src 'none'; connect-src 'none'; script-src " + entry + "; style-src 'unsafe-inline'";
  const attempts = [];
  let bridge = "pending";
  await launcher.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.href === host + "/") return route.fulfill({contentType:"text/html",
      body:'<iframe sandbox="allow-scripts" src="/page/index.html"></iframe>'});
    if (url.href === entry + "index.html") return route.fulfill({
      path:join(uiDir,"../page/index.html"), headers:{"content-security-policy":policy},
    });
    if (url.href === entry + "launch.js") return route.fulfill({path:join(uiDir,"../page/launch.js")});
    if (url.href === entry + "_magpie/bridge.js") {
      const ready = bridge === "pending" ? "new Promise(() => {})" : "Promise.resolve({dark:true})";
      return route.fulfill({contentType:"text/javascript", body:`window.magpie = {ready:${ready},service:"http://localhost:4397/"};
        document.documentElement.style.setProperty("--magpie-accent", "#123abc");`});
    }
    if (url.origin !== base || url.pathname !== "/") throw Error("Unexpected launcher request");
    attempts.push(url.href);
    if (bridge === "waiting") return route.fulfill({status:204});
    return route.fulfill({contentType:"text/html; charset=utf-8",body:"<p>已连接</p>"});
  });
  try {
    await launcher.goto(host);
    const view = launcher.frameLocator("iframe");
    const retry = view.getByRole("link",{name:"重新连接"});
    await view.getByText(/等待 Magpie 响应超时/).waitFor({timeout:8500});
    assert.equal(attempts.length, 0);
    bridge = "waiting";
    await retry.click();
    await view.getByText("正在连接玉衡本机服务…").waitFor();
    await view.getByText(/玉衡本机服务未响应/).waitFor({timeout:12000});
    assert.equal(attempts.length, 3);
    bridge = "ready";
    await retry.click();
    await view.getByText("已连接").waitFor();
    assert.deepEqual(attempts, Array(4).fill(base + "/?theme=dark&accent=%23123abc"));
  } finally {
    await launcher.close();
  }
}
const divider = $('.sidebar-divider[role="separator"]');
const sidebarWidth = () => $(".sidebar").evaluate(s=>s.offsetWidth);
async function checkButtonHover(selector) {
  const button = $(selector);
  await page.mouse.move(1,1);
  await button.scrollIntoViewIfNeeded();
  const before = await button.boundingBox();
  await button.hover();
  assert.equal(await button.evaluate(el=>getComputedStyle(el).transform),"none");
  assert.deepEqual(await button.boundingBox(),before,selector+" moved on hover");
}
async function waitForDisclosures() {
  await $("details.animating").first().waitFor({state:"detached"});
}
async function checkDisclosureMotion(fold) {
  const inspect = async (opening,reverse) => fold.evaluate(async (el,{opening,reverse})=>{
    const handle = el.querySelector("summary");
    const height = () => el.getBoundingClientRect().height;
    const from = height();
    handle.click();
    const motion = el.getAnimations().find(a=>a.effect.getKeyframes().some(frame=>frame.height));
    if (!motion) throw Error("No height animation on " + el.className);
    motion.pause();
    motion.currentTime = motion.effect.getTiming().duration * .4;
    const mid = height();
    const [a,b] = motion.effect.getKeyframes().map(k=>parseFloat(k.height));
    const position = handle.getBoundingClientRect().y;
    if (reverse) handle.click();
    else motion.play();
    await motion.finished;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {
      smooth:opening ? a<mid && mid<b : a>mid && mid>b,
      restored:Math.abs(height()-(reverse ? from : b))<1,
      settled:!el.classList.contains("animating") && !el.classList.contains("closing"),
      fixed:Math.abs(handle.getBoundingClientRect().y-position)<1,
      open:el.open,
    };
  },{opening,reverse});
  for(const [opening,reverse] of [[true,true],[true,false],[false,true],[false,false]]) {
    assert.deepEqual(await inspect(opening,reverse),{smooth:true,restored:true,settled:true,fixed:true,open:reverse ? !opening : opening});
  }
  await page.emulateMedia({reducedMotion:"reduce"});
  assert.ok(await fold.evaluate(el=>{
    el.querySelector("summary").click();
    const instant=el.open && !el.classList.contains("animating") && !el.getAnimations().length;
    el.querySelector("summary").click();
    return instant && !el.open;
  }));
  await page.emulateMedia({reducedMotion:"no-preference"});
}
async function panelGeometry() {
  return $("body").evaluate(async body => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const panels = {};
    for (const selector of [".plugin-bar", ".sidebar", ".sidebar-divider", ".workspace", ".fp-card"]) {
      const rect = body.querySelector(selector).getBoundingClientRect();
      panels[selector] = [rect.x,rect.width];
    }
    const area = body.querySelector(".workspace-scroll");
    return { panels, scrolling: area.scrollHeight > area.clientHeight };
  });
}
async function checkPageScrollbar(theme) {
  const root = $(".workspace-scroll");
  const stationary = () => $("body").evaluate(body => {
    const rects = [".plugin-bar",".sidebar",".model-tools",".model-list",".sidebar-divider"].map(selector=>{
      const {x,y,width,height}=body.querySelector(selector).getBoundingClientRect();
      return {x,y,width,height};
    });
    return {rects,listTop:body.querySelector("#modelsList").scrollTop,bodyTop:body.scrollTop,windowTop:window.scrollY};
  });
  const style = () => root.evaluate(el => ({
    bar:getComputedStyle(el,"::-webkit-scrollbar").backgroundColor,
    track:getComputedStyle(el,"::-webkit-scrollbar-track").backgroundColor,
    thumb:getComputedStyle(el,"::-webkit-scrollbar-thumb").backgroundColor,
    width:el.clientWidth,
    right:el.getBoundingClientRect().right,
    top:el.getBoundingClientRect().top,
    bottom:el.getBoundingClientRect().bottom,
    contentTop:el.querySelector(".workspace").getBoundingClientRect().top + el.scrollTop,
    gutter:el.offsetWidth-el.clientWidth,
    y:el.scrollTop,
  }));
  const transparent = "rgba(0, 0, 0, 0)";
  async function waitForIdle() {
    await $(".workspace-scroll:not(.page-scrolling)").waitFor({state:"attached"});
    await root.evaluate(el=>Promise.all(el.getAnimations().filter(a=>a.transitionProperty==="--page-thumb").map(a=>a.finished)));
  }
  await waitForIdle();
  const fixed = await stationary();
  const start = await style();
  assert.equal(start.top,fixed.rects[0].y);
  assert.equal(start.bottom,page.viewportSize().height);
  assert.equal(start.contentTop,fixed.rects[1].y);
  assert.equal(start.right,page.viewportSize().width);
  assert.equal(start.bar,transparent);
  assert.equal(start.track,transparent);
  assert.equal(start.thumb,transparent);
  await root.evaluate(el=>el.scrollTo({top:85,behavior:"instant"}));
  await $(".workspace-scroll.page-scrolling").waitFor({state:"attached"});
  const active = await style();
  assert.ok(active.y > 0);
  assert.equal(active.track,transparent);
  assert.notEqual(active.thumb,transparent);
  assert.equal(active.width,start.width);
  assert.deepEqual(await stationary(),fixed);
  const openCard = $(".fp-card:has(.fp-disclosure[open])").first();
  if (await openCard.isVisible()) {
    const top = (await openCard.boundingBox()).y;
    const heading = await openCard.locator(".fp-heading").boundingBox();
    assert.ok(Math.abs(heading.y-Math.max(top+1,fixed.rects[1].y))<1,"sticky header must not obscure the match");
  }
  await page.screenshot({path:join(dir,"scroll-"+theme+"-active.png")});
  await waitForIdle();
  const idle = await style();
  assert.equal(idle.thumb,transparent);
  assert.equal(idle.width,start.width);
  assert.equal(idle.y,active.y);
  // The scroll area reaches the last card's edge. Compare the entire
  // scrollbar to the theme background, without sampling card pixels.
  const png = await page.screenshot({path:join(dir,"scroll-"+theme+"-idle.png")});
  const background = await $("body").evaluate(el=>getComputedStyle(el).backgroundColor);
  const uniform = await page.evaluate(async ({data,width,background})=>{
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:"image/png"}));
    const canvas = document.createElement("canvas");
    canvas.width=bitmap.width-width;
    canvas.height=bitmap.height;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(bitmap,-width,0);
    bitmap.close();
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const colors=new Uint32Array(pixels.buffer);
    ctx.fillStyle=background;
    ctx.fillRect(0,0,1,1);
    const expected=new Uint32Array(ctx.getImageData(0,0,1,1).data.buffer)[0];
    return colors.every(color=>color===expected);
  },{data:png.toString("base64"),width:idle.right-idle.gutter,background});
  assert.equal(uniform,true,theme+" scrollbar should blend into the page");
  await root.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:"instant"}));
  await panelGeometry();
  assert.deepEqual(await stationary(),fixed);
  await root.evaluate(el=>el.scrollTo({top:0,behavior:"instant"}));
  await waitForIdle();
  assert.deepEqual(await stationary(),fixed);
}
async function checkTimelineLayout() {
  const problems = await $(".timeline").evaluate(panel=>{
    const issues = [];
    for (const row of panel.querySelectorAll(".tl-run")) {
      const bounds = sel => row.querySelector(sel).getBoundingClientRect();
      const summary = bounds(".tl-summary"), time = bounds("time");
      const arrow = bounds(".tl-summary > .icon"), result = row.querySelector(".tl-outcome")?.getBoundingClientRect();
      const mid = rect => (rect.top + rect.bottom) / 2;
      if (time.left - summary.left < 9 || summary.right - arrow.right < 9) issues.push("padding");
      if (!result && row.dataset.kind!=="pelican") issues.push("missing outcome");
      if ((result && Math.abs(mid(arrow)-mid(result)) > 1) || Math.abs(mid(summary)-mid(arrow)) > 1) issues.push("center");
      if (result?.right > arrow.left || bounds(".tl-models").right > (result?.left ?? arrow.left)) issues.push("overlap");
      if (!row.open || !row.querySelector(".tl-target")) continue;
      let previous = summary;
      for (const card of row.querySelectorAll(".tl-target")) {
        const rect = card.getBoundingClientRect();
        if (rect.top-previous.bottom < 8) issues.push("vertical spacing");
        if (card.scrollWidth>card.clientWidth+1) issues.push("overflow");
        previous = rect;
      }
    }
    return issues;
  });
  assert.deepEqual(problems,[]);
}
async function checkFlatRows() {
  const issue = await $("#modelsList").evaluate(list=>{
    for(const row of list.querySelectorAll(".model-choice:not([hidden])")) {
      const rect = selector=>row.querySelector(selector).getBoundingClientRect();
      const title = rect(".selected-title"), name = rect(".model-choice-name"), meta = rect(".selected-meta");
      const centered = selector=>Math.abs(rect(selector).y+rect(selector).height/2-title.y-title.height/2)<0.5;
      if (!centered("input") || !centered(".model-edit")) return "unaligned controls";
      if (name.height>20 || meta.height>16 || title.bottom>meta.top || meta.bottom-title.top>38) return "more than two lines";
      if (title.right-rect(".model-edit").right>1 || name.right>rect(".model-edit").left) return "overlap";
      for(const badge of row.querySelectorAll(".effort,.paused")){
        const b=badge.getBoundingClientRect();
        if (b.top<title.top || b.bottom>title.bottom || b.right>rect(".model-edit").left) return "misplaced status";
      }
      for(const line of [".model-choice-name",".model-source",".model-route"]) {
        const el = row.querySelector(line);
        if(el && (el.scrollHeight>el.clientHeight+1 || getComputedStyle(el).whiteSpace!=="nowrap")) return line;
      }
    }
    return null;
  });
  assert.equal(issue,null);
}
async function dragDivider(dx, cancel = false) {
  const rect = await divider.boundingBox();
  const x = rect.x + rect.width/2, y = rect.y + rect.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y,{steps:6});
  if (cancel) await page.keyboard.press("Escape");
  await page.mouse.up();
}
async function screenshot(name){
  await checkFlatRows();
  assert.equal(await $(".mode-switch .is-current").count(),1);
  assert.equal(await $(".mode-switch .is-current input:checked").count(),1);
  assert.equal(await $(".mode-switch .is-current").evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
  await page.screenshot({path:join(dir,name+".png"),animations:"disabled"});
  const result = await $("body").evaluate(b=>{
    const invalid=[];
    const marker = b.querySelector(".mode-indicator").getBoundingClientRect();
    const active = b.querySelector(".mode-option.is-current").getBoundingClientRect();
    if (["left","right","top","bottom"].some(edge=>Math.abs(marker[edge]-active[edge])>1)) invalid.push("mode-indicator");
    const sidebar = b.querySelector(".sidebar").getBoundingClientRect();
    const bar = b.querySelector(".plugin-bar").getBoundingClientRect();
    const bench = b.querySelector(".workbench").getBoundingClientRect();
    const workspace = b.querySelector(".workspace").getBoundingClientRect();
    const scroll = b.querySelector(".workspace-scroll");
    if (Math.abs(scroll.getBoundingClientRect().right-innerWidth)>1 || scroll.scrollWidth>scroll.clientWidth ||
        bench.width!==Math.min(1380,b.clientWidth-(scroll.offsetWidth-scroll.clientWidth)) || bench.left!==bar.left || bench.right!==bar.right ||
        sidebar.left!==bar.left || Math.abs(workspace.right-bar.right)>1) invalid.push("page margins");
    const refresh = b.querySelector(".sidebar-heading #refresh")?.getBoundingClientRect();
    const batch = b.querySelector(".sidebar-heading #batchSettings")?.getBoundingClientRect();
    const filter = b.querySelector(".sidebar-heading #modelFilter").getBoundingClientRect();
    const scope = b.querySelector(".model-scope").getBoundingClientRect();
    const tile = b.querySelector(".scope-indicator").getBoundingClientRect();
    const selectedScope = b.querySelector('.model-scope [aria-pressed="true"]').getBoundingClientRect();
    if (["left","right","top","bottom"].some(edge=>Math.abs(tile[edge]-selectedScope[edge])>1)) invalid.push("scope-indicator");
    if (!refresh?.width || refresh.top-sidebar.top > 16 || refresh.right>scope.left) invalid.push("refresh");
    if (!filter.width || filter.right>refresh.left || Math.abs(filter.y-refresh.y)>1) invalid.push("filter");
    if (!batch?.width || batch.left-sidebar.left>16 || batch.right>filter.left || Math.abs(batch.y-refresh.y)>1) invalid.push("batch");
    if (b.querySelector(".sidebar-footer, #modelCount, #modelsHeading") || scope.right>sidebar.right-4) invalid.push("model toolbar");
    for (const row of b.querySelectorAll(".test-row,.fp-card,.result-metrics,.result-metrics > div,.fp-match,.fp-ranking li,.rank-body,.drawing-meta,.model-ranking,.iq-panel,.iq-entry,.iq-question")) {
      if (row.clientWidth && row.scrollWidth>row.clientWidth+1) invalid.push(row.className || row.tagName);
    }
    for (const heading of b.querySelectorAll(".svg-result-heading")) {
      if (!heading.clientWidth) continue;
      const centers = ["input","strong",".svg-result-retry > svg",".provider-icon"].map(selector=>{
        const box = heading.querySelector(selector).getBoundingClientRect();
        return box.y + box.height/2;
      });
      if (Math.max(...centers)-Math.min(...centers)>.5) invalid.push("drawing header alignment");
    }
    for (const picture of b.querySelectorAll(".svg-result-preview img")) {
      const preview = picture.parentElement;
      if (picture.offsetHeight > preview.clientHeight || picture.offsetWidth > preview.clientWidth)
        invalid.push("cropped drawing thumbnail");
    }
    for (const top of b.querySelectorAll(".fp-top")) {
      const sizes = [...top.querySelectorAll(".fp-match-model > *, .fp-probability > *")].map(el=>getComputedStyle(el).fontSize);
      if (new Set(sizes).size !== 1) invalid.push("fingerprint summary font");
    }
    for (const rank of b.querySelectorAll(".fp-ranking li:first-child .fp-rank")) {
      const {width,height} = rank.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(rank).borderTopLeftRadius);
      if (width && (width !== height || !(radius > 0 && radius < width/2))) invalid.push("fingerprint rank badge");
    }
    for(const s of b.querySelectorAll("select")){
      if(!s.clientWidth) continue;
      const a=s.parentNode.querySelectorAll("svg"), box=s.getBoundingClientRect(), chevron=a[0]?.getBoundingClientRect();
      if(a.length!==1 || !chevron || Math.abs(chevron.top+chevron.height/2-box.top-box.height/2)>1 || box.right-chevron.right<11.9 || parseFloat(getComputedStyle(s).paddingRight)<36 || getComputedStyle(a[0]).pointerEvents!=="none")invalid.push(s.id);
    }
    for (const dialog of b.querySelectorAll(".settings-dialog[open]")) {
      const content = dialog.querySelector(".modal-content");
      const head = dialog.querySelector(".modal-heading").getBoundingClientRect();
      const foot = dialog.querySelector(".modal-footer").getBoundingClientRect();
      if (content.scrollWidth>content.clientWidth || head.top<0 || foot.bottom>innerHeight || foot.top<head.bottom)
        invalid.push(dialog.id+" overflow");
      for (const row of dialog.querySelectorAll(".settings-title,.settings-id,.form-field,.batch-field,summary")) {
        if (row.scrollWidth>row.clientWidth+1) invalid.push(dialog.id+" "+row.className);
      }
    }
    return {overflow:b.scrollWidth-b.clientWidth,invalid};
  });
  assert.deepEqual(result,{overflow:0,invalid:[]},name+" "+JSON.stringify(result));
}
try {
  await checkLauncher();
  await page.goto("http://localhost:3456/?theme=light");
  await $("body.ready").waitFor();
  assert.equal(await $("title").textContent(),"玉衡");
  await $(".empty-brand").evaluate(async image=>{
    await image.decode();
    if (!image.naturalWidth || image.naturalWidth!==image.naturalHeight) throw Error("Unexpected plugin icon");
  });
  assert.equal(await $(".usage-section, #metricsScope").count(),0);
  await $(".tl-message").getByText(/测试结束后/).waitFor();
  const batchButton = frame.getByRole("button",{name:"批量设置",exact:true});
  assert.equal(await batchButton.textContent(),"");
  assert.equal(await batchButton.getAttribute("title"),"批量设置");
  assert.equal(await batchButton.locator('svg use[href="#settings-2"]').count(),1);
  assert.deepEqual(await $(".model-tools button").evaluateAll(nodes=>nodes.map(n=>n.id)),["batchSettings","modelFilter","refresh"]);
  assert.deepEqual(await $(".mode-switch strong").allTextContents(),["鹈鹕测试","糖果测试","智力测试","指纹测试"]);
  assert.equal(await $("#auditView,#modeAudit,#auditStart").count(),0);
  assert.equal(await $("#themeButton,#benchmarkSelect,.benchmark-control").count(),0);
  assert.equal(await $("html").getAttribute("data-theme"),"light");
  await $(".sidebar-divider[aria-valuenow]").waitFor();
  const originalWidth = await sidebarWidth();
  await divider.hover();
  assert.equal(await divider.evaluate(el=>getComputedStyle(el,"::before").width),"2px");
  assert.equal((await divider.boundingBox()).width,12);
  await dragDivider(80,true);
  assert.equal(await sidebarWidth(),originalWidth);
  const handle = await divider.boundingBox();
  await page.mouse.move(handle.x + 6, handle.y + 30);
  await page.mouse.down();
  await page.mouse.move(handle.x + 36, handle.y + 30);
  await divider.evaluate(el => el.dispatchEvent(new PointerEvent("pointermove", {
    pointerId:1, pointerType:"mouse", buttons:0, clientX:800,
  })));
  await page.mouse.move(handle.x + 96, handle.y + 30);
  await page.mouse.up();
  assert.equal(await sidebarWidth(),originalWidth + 30);
  await divider.press("Enter");
  const written = page.waitForResponse(r => r.url().endsWith("/api/state") && r.request().method()==="POST" &&
    JSON.parse(r.request().postData())["apicheck.sidebarWidth.v1"] === String(originalWidth+80));
  await dragDivider(80);
  assert.equal(await sidebarWidth(),originalWidth+80);
  await written;
  await page.reload();
  await $(".sidebar-divider[aria-valuenow]").waitFor();
  assert.equal(await sidebarWidth(),originalWidth+80);
  await page.setViewportSize({width:710,height:542});
  await divider.evaluate(async el=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if (el.getAttribute("aria-valuenow")!==el.getAttribute("aria-valuemax")) throw Error("Expected sidebar to reach the available width limit");
  });
  assert.equal((await $(".workspace").boundingBox()).width,400);
  await page.setViewportSize({width:360,height:670});
  await divider.waitFor({state:"hidden"});
  await page.setViewportSize({width:847,height:542});
  await $(`.sidebar-divider[aria-valuenow="${originalWidth+80}"]`).waitFor();
  assert.equal(await sidebarWidth(),originalWidth+80);
  await divider.press("ArrowLeft");
  assert.equal(await sidebarWidth(),originalWidth+72);
  await divider.dblclick();
  assert.equal(await sidebarWidth(),originalWidth);
  assert.ok(await $("#modeCandy").isChecked());
  await $("body").evaluate(()=>{ window.failReference = true; });
  const sliding = await $(".mode-switch").evaluate(async bar=>{
    const indicator = bar.querySelector(".mode-indicator");
    const from = indicator.getBoundingClientRect().left;
    bar.querySelector("#modeFingerprint").click();
    const to = bar.querySelector(".mode-option.is-current").getBoundingClientRect().left;
    const slide = indicator.getAnimations().find(a=>a.transitionProperty==="left");
    if (!slide) return false;
    slide.pause();
    slide.currentTime = slide.effect.getTiming().duration / 4;
    const mid = indicator.getBoundingClientRect().left;
    slide.finish();
    return from < mid && mid < to && Math.abs(indicator.getBoundingClientRect().left-to)<1;
  });
  assert.equal(sliding,true);
  await $(".fp-bank").getByText("参考库加载失败").waitFor();
  await page.emulateMedia({reducedMotion:"reduce"});
  await $("label[for=modeCandy]").click();
  assert.equal(await $(".mode-indicator").evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
  assert.equal(await $(".scope-indicator").evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await $("#modeCandy").press("ArrowLeft");
  assert.ok(await $("#modePelican").isChecked());
  assert.match(await $("#benchmarkPrompt").textContent(),/SVG/);
  await $("#modePelican").press("ArrowRight");
  assert.ok(await $("#modeCandy").isChecked());
  assert.match(await $("#benchmarkPrompt").textContent(),/糖果/);
  assert.equal(await $("#modelsList details,.source-group,.account-toggle,.gateway-model").count(),0);
  const sourceLogo = $('.model-choice[data-provider="alpha"]:visible .selected-meta img').first();
  await sourceLogo.evaluate(image=>image.decode());
  assert.ok(await sourceLogo.evaluate(image=>image.naturalWidth>0));
  const sourceLogoData = await sourceLogo.getAttribute("src");
  async function checkProviderLogo(container) {
    const logo = container.locator(".provider-icon > img");
    assert.equal(await logo.count(), 1);
    assert.equal(await logo.getAttribute("src"), sourceLogoData);
    assert.ok(await logo.evaluate(async image => {
      await image.decode();
      const box = image.getBoundingClientRect();
      const parent = image.parentElement.getBoundingClientRect();
      return box.width >= 20 && box.width <= parent.width && box.height <= parent.height;
    }));
    assert.equal(await container.locator(".target-source :is(img,svg), .provider-icon svg").count(), 0);
  }
  assert.equal(await $('.model-choice[data-provider="beta"] .provider-mark svg').count(),2);
  assert.equal(await $(".all-count").textContent(),"10");
  assert.equal(await $(".model-choice:visible").count(),10);
  assert.equal(await $(".model-choice[data-duplicate-route]:visible").count(),0);
  assert.equal(await $(".picked-count").textContent(),"0");
  assert.equal(await $(".model-choice .effort").count(),0);
  const selectedView = $(".model-scope").getByText("已选",{exact:true});
  const allView = $(".model-scope").getByText("全部",{exact:true});
  const filterButton = frame.getByRole("button",{name:"筛选模型",exact:true});
  const panel = $("#modelFilters");
  const choice = name=>panel.getByRole("button",{name,exact:true});
  await filterButton.press("Enter");
  await panel.waitFor();
  assert.equal(await panel.locator(".provider-mark img").first().getAttribute("src"),sourceLogoData);
  await choice("alpha").click();
  assert.equal(await $(".model-choice:visible").count(),2);
  await choice("beta").click();
  assert.equal(await $(".model-choice:visible").count(),3);
  await choice("gpt-demo").click();
  assert.equal(await $(".model-choice:visible").count(),2);
  await $("#filterAccount").selectOption("disabled");
  assert.equal(await $(".model-choice:visible").count(),1);
  assert.ok(await $(".model-choice:visible .paused").isVisible());
  await screenshot("model-filters");
  await page.keyboard.press("Escape");
  await panel.waitFor({state:"hidden"});
  assert.ok(await filterButton.evaluate(el=>el.classList.contains("filtered")));
  await $(".model-search").fill("没有这个模型");
  assert.ok(await $(".missing").isVisible());
  await $(".model-search").fill("");
  await filterButton.click();
  await choice("gpt-demo").click();
  assert.equal(await $(".account-choice:visible").count(),2);
  await $("#filterAccount").selectOption("auto");
  assert.equal(await $(".model-choice[data-duplicate-route]:visible").count(),2);
  await choice("重置").click();
  await choice("关闭筛选").click();
  assert.ok(await filterButton.evaluate(el=>!el.classList.contains("filtered")));
  assert.equal(await $(".model-choice:visible").count(),10);
  const undoNotice = $(".selection-undo");
  const undoSelection = frame.getByRole("button",{name:"撤销",exact:true});
  assert.ok(await undoNotice.isHidden());
  for (const direction of [1,-1]) {
    assert.ok(await $(".model-scope").evaluate((bar,direction)=>{
      const indicator = bar.querySelector(".scope-indicator");
      const left = () => indicator.getBoundingClientRect().left;
      const from = left();
      bar.querySelector('[aria-pressed="false"]').click();
      const to = bar.querySelector('[aria-pressed="true"]').getBoundingClientRect().left;
      const slide = indicator.getAnimations().find(a=>a.transitionProperty==="left");
      if (!slide) return false;
      slide.pause();
      slide.currentTime=slide.effect.getTiming().duration/4;
      const mid = left();
      slide.finish();
      return direction*(mid-from)>0 && direction*(to-mid)>0 && Math.abs(left()-to)<1;
    },direction));
  }
  await selectedView.click();
  assert.equal(await $(".model-choice:visible").count(),0);
  assert.match(await $(".missing").textContent(),/暂无已选/);
  await allView.click();
  assert.equal(await $(".extra-models, .selection-toolbar, #selectionCount, #selectModels").count(),0);
  await $(".model-search").fill("停用");
  assert.equal(await $(".model-choice:visible").count(),2);
  assert.equal(await $(".account-choice .paused:visible").count(),2);
  await $(".model-search").fill("extra-demo");
  assert.equal(await $(".account-choice:visible").count(),1);
  await $(".account-choice:visible input").check();
  await $(".model-search").fill("");
  assert.equal(await $(".model-choice:visible").count(),11);
  await $(".account-choice[data-pin-only] input").uncheck();
  assert.equal(await $(".account-choice:visible").count(),3);
  await undoSelection.click();
  assert.ok(await $(".account-choice[data-pin-only] input").isChecked());
  assert.ok(await undoNotice.isHidden());
  await $("body").evaluate(()=>{window.fastUndo=true;});
  await $(".account-choice[data-pin-only] input").uncheck();
  await undoNotice.waitFor({state:"hidden"});
  assert.equal(await $(".picked-count").textContent(),"0");
  await $("body").evaluate(()=>{window.fastUndo=false;});
  assert.equal(await $(".account-choice .paused:visible").count(),1);
  await screenshot("accounts");
  await $(".model-search").fill("alpha gpt-demo 实验账号");
  assert.equal(await $(".model-choice:visible").count(),1);
  await $(".model-search").fill("");
  await screenshot("empty");
  const paused = $(".account-choice:has(.paused) input").first();
  await paused.check();
  await selectedView.click();
  assert.equal(await $(".model-choice:visible").count(),1);
  assert.ok(await paused.isVisible());
  assert.equal(await $("#modelsList details, #modelsList .gateway-model").count(),0);
  assert.equal(await $("#modelsList > .model-choice:visible strong").textContent(),"gpt-demo");
  assert.equal(await $("#modelsList > .model-choice:visible .selected-meta").textContent(),"alpha · 实验账号");
  assert.equal(await $("#modelsList > .model-choice:visible .selected-title .paused").textContent(),"已停用");
  assert.equal(await $("#modelsList > .model-choice:visible .selected-meta img").getAttribute("src"),sourceLogoData);
  assert.equal(await $(".all-count").textContent(),"10");
  assert.equal(await $(".picked-count").textContent(),"1");
  await $(".model-choice:visible .model-edit").click();
  assert.equal(await $("#modelDialog .settings-route").textContent(),"alpha · 实验账号");
  await checkProviderLogo($("#modelDialog"));
  assert.ok(await $("#modelDialog .result-paused").isVisible());
  assert.equal(await $("#settingsModelId").textContent(),"alpha/gpt-demo");
  assert.ok(await $("#modelId").isHidden());
  assert.ok(await $("#modelName").evaluate(input=>document.activeElement===input));
  await screenshot("settings-account");
  await $("#pricingParameters summary").hover();
  await screenshot("settings-hover-collapsed");
  await $("#advancedParameters summary").click();
  await waitForDisclosures();
  await $("#advancedParameters summary").hover();
  await screenshot("settings-hover-advanced");
  await $("#modelEffort").selectOption("xhigh");
  assert.match(await $(".settings-preview").textContent(),/极高/);
  await $("#saveModel").click();
  await $("#modelDialog").waitFor({state:"hidden"});
  assert.equal(await $(".model-choice:visible .selected-title .effort").textContent(),"极高");
  assert.equal(await $(".model-choice:visible .selected-meta").textContent(),"alpha · 实验账号");
  await screenshot("selected-account");
  await divider.press("Home");
  await screenshot("selected-compact");
  await divider.press("Enter");
  await $(".model-search").fill("实验账号");
  assert.ok(await paused.isVisible());
  await $(".model-search").fill("beta");
  assert.equal(await $(".model-choice:visible").count(),0);
  await $(".model-search").fill("");
  await allView.click();
  assert.ok(await paused.isChecked());
  const sameModel = $(".model-choice:not(.account-choice) input").first();
  await $(".model-search").fill("自动分配");
  await sameModel.check();
  await $(".model-search").fill("");
  assert.equal(await $(".picked-count").textContent(),"2");
  await selectedView.click();
  assert.deepEqual(await $("#modelsList > .model-choice:visible strong").allTextContents(),["gpt-demo","gpt-demo"]);
  assert.equal(await $(".all-count").textContent(),"11");
  assert.equal(await $(".picked-count").textContent(),"2");
  const automatic = $("#modelsList > .model-choice:visible:not(.account-choice)");
  await filterButton.click();
  await $("#filterAccount").selectOption("disabled");
  assert.equal(await $(".model-choice:visible").count(),1);
  assert.equal(await $(".picked-count").textContent(),"2");
  assert.equal(await $(".model-choice.is-selected").count(),2);
  await choice("重置").click();
  await choice("关闭筛选").click();
  assert.equal(await automatic.locator(".selected-meta").textContent(),"alpha · 自动分配");
  await screenshot("flat-selection");
  await automatic.locator("input").uncheck();
  assert.equal(await $("#modelsList > .model-choice:visible").count(),1);
  assert.match(await undoNotice.textContent(),/已取消 1 项/);
  assert.equal(await undoSelection.locator("use").getAttribute("href"),"#undo-2");
  assert.ok(await undoSelection.locator("use").evaluate(el=>el.getBBox().width>0));
  await divider.press("Home");
  await screenshot("undo-compact");
  const undoBox = await undoNotice.boundingBox(), sideBox = await $(".sidebar").boundingBox();
  assert.ok(Math.abs(undoBox.x+undoBox.width/2-sideBox.x-sideBox.width/2)<1);
  assert.ok(sideBox.y+sideBox.height-undoBox.y-undoBox.height<=18);
  await divider.press("Enter");
  await paused.uncheck();
  assert.match(await undoNotice.textContent(),/已取消 2 项/);
  assert.equal(await $(".picked-count").textContent(),"0");
  assert.ok(await $(".missing").isVisible());
  await screenshot("undo-empty");
  await undoSelection.focus();
  await page.setViewportSize({width:360,height:670});
  await screenshot("undo-narrow");
  assert.ok(await undoNotice.evaluate(el=>{
    const box = el.getBoundingClientRect();
    return box.top >= el.parentElement.querySelector(".missing").getBoundingClientRect().bottom &&
      box.bottom <= el.parentElement.getBoundingClientRect().bottom;
  }));
  await undoSelection.press("Enter");
  assert.ok(await paused.isChecked());
  assert.ok(!await sameModel.isChecked());
  assert.equal(await $(".model-choice:visible .effort").textContent(),"极高");
  assert.match(await undoNotice.textContent(),/已取消 1 项/);
  assert.ok(await undoNotice.evaluate(el=>el.getBoundingClientRect().top >=
    el.parentElement.querySelector(".model-list").getBoundingClientRect().bottom));
  await undoSelection.press("Space");
  assert.ok(await sameModel.isChecked());
  assert.ok(await paused.isChecked());
  assert.ok(await undoNotice.isHidden());
  assert.equal(await $(".picked-count").textContent(),"2");
  assert.ok(await sameModel.evaluate(el=>el===document.activeElement));
  await page.setViewportSize({width:847,height:542});
  await automatic.locator("input").uncheck();
  await $(".model-choice:visible .model-edit").click();
  await $("#modelDialog").waitFor();
  await page.keyboard.press("Escape");
  await allView.click();
  assert.ok(await paused.isChecked());
  assert.ok(!await sameModel.isChecked());
  const single = $('.model-choice[data-provider="beta"]:not(.account-choice)');
  await $(".model-search").fill("自动分配");
  await sameModel.check();
  assert.ok(await undoNotice.isHidden());
  await sameModel.uncheck();
  await single.locator("input").check();
  await $(".model-search").fill("");
  assert.equal(await $(".model-choice:visible .effort").count(),1);
  assert.equal(await $(".selected-meta .effort").count(),0);
  await screenshot("single-account");
  assert.equal(await single.locator("input").isChecked(),true);
  await single.locator("input").uncheck();
  await $("body").evaluate(()=>{ window.failReference = true; });
  await $("label[for=modeFingerprint]").click();
  const referenceRetry = frame.getByRole("button",{name:"重试加载指纹参考库"});
  await referenceRetry.waitFor();
  assert.ok(await $("#fingerprintStart").isDisabled());
  await referenceRetry.click();
  await $(".fp-bank").getByText(/84 个模型/).waitFor();
  assert.ok(await referenceRetry.isHidden());
  await $("#fingerprintStart:enabled").waitFor();
  await checkButtonHover("#fingerprintStart");
  await screenshot("fingerprint-before");
  await $("body").evaluate(()=>{window.holdSample=true;});
  await $("#fingerprintStart").click();
  const activeSamples = $('.fp-sample[role="progressbar"]');
  const live = activeSamples.first();
  await live.waitFor();
  assert.equal(await activeSamples.count(),3);
  assert.equal(await live.getAttribute("aria-valuenow"),"242");
  assert.equal(await live.getAttribute("aria-valuemax"),"318");
  assert.match(await live.innerText(),/242 \/ 318/);
  await dragDivider(95);
  assert.equal(await sidebarWidth(),originalWidth+95);
  await screenshot("sampling");
  await filterButton.click();
  await choice("beta").click();
  await page.keyboard.press("Escape");
  await panel.waitFor({state:"hidden"});
  assert.ok(await live.isVisible());
  await filterButton.click();
  await choice("重置").click();
  await choice("关闭筛选").click();
  await divider.press("Enter");
  await selectedView.click();
  assert.ok(await live.isVisible());
  await allView.click();
  assert.equal(await live.evaluate(tile => getComputedStyle(tile,"::before").backgroundImage),"none");
  const fraction = await live.evaluate(tile => parseFloat(getComputedStyle(tile,"::before").width) / tile.getBoundingClientRect().width);
  assert.ok(Math.abs(fraction-242/318)<0.02);
  await paused.uncheck();
  await undoSelection.click();
  assert.ok(await paused.isChecked());
  assert.ok(await live.isVisible());
  assert.equal(await live.getAttribute("aria-valuenow"),"242");
  await paused.uncheck();
  await $(".model-search").fill("beta");
  await single.locator("input").check();
  await $("#batchSettings").click();
  await $("#batchDialog").waitFor();
  await page.keyboard.press("Escape");
  assert.match(await $(".fp-estimate").textContent(),/本轮 1 个目标/);
  assert.match(await $(".fp-next").textContent(),/未参加本轮/);
  await live.waitFor();
  await $("body").evaluate(()=>window.emitCount(355));
  await $('.fp-sample[aria-valuenow="318"]').waitFor();
  await single.locator("input").uncheck();
  await $(".model-search").fill("");
  assert.ok(await $("#fingerprintStart").isEnabled());
  await $("body").evaluate(()=>window.releaseSample());
  await $(".fp-match").waitFor();
  assert.equal(await activeSamples.count(),0);
  await paused.check();
  assert.deepEqual(fingerprints,["paused","paused","paused"]);
  assert.equal(await $(".fp-ranking li:visible").count(),0);
  assert.equal(await $(".fp-sample:visible").count(),0);
  assert.equal(await $(".fp-top strong:visible").count(),1);
  assert.match(await $(".fp-score").textContent(),/%/);
  assert.equal(await $(".fp-card .fp-source").textContent(),"alpha · 实验账号");
  await checkProviderLogo($(".fp-identity"));
  assert.equal(await $(".fp-card .result-paused").textContent(),"已停用");
  await $('.tl-run[data-kind="fingerprint"]').waitFor();
  const leaderboard = $(".model-ranking");
  async function checkRankingColumns() {
    const table = leaderboard.locator(".rank-table");
    assert.deepEqual((await table.locator("th").allTextContents()).slice(2,4),["供应商","账号/密钥"]);
    assert.ok(await table.evaluate(el=>Array.from(el.tBodies[0].rows).every(row=>{
      if (row.matches(".rank-facts")) return row.cells[0].colSpan === 6;
      if (row.cells.length !== 6 || !row.cells[2].querySelector(".provider-mark + .rank-source")
        || !row.cells[3].querySelector(".rank-account")) return false;
      const provider = row.cells[2].getBoundingClientRect();
      const account = row.cells[3].getBoundingClientRect();
      return provider.right <= account.left + 1 && Math.abs(provider.top + provider.height/2 - account.top - account.height/2) < 1;
    })));
  }
  assert.ok(await leaderboard.evaluate(el=>el.nextElementSibling.matches(".timeline")));
  await leaderboard.getByText("平均 1,215 Tokens").waitFor();
  await checkRankingColumns();
  assert.equal(await $(".fp-disclosure").getAttribute("data-tone"),"neutral");
  // Reproduce a scrollbar that takes up layout space even on overlay-scrollbar hosts.
  await $("html").evaluate(root=>{
    const style = document.createElement("style");
    style.id = "classic-scrollbars";
    style.textContent = ".workspace-scroll::-webkit-scrollbar { width: 12px }";
    root.querySelector("head").append(style);
  });
  // Wait for the new gutter measurement and the resulting divider resize
  // before comparing layouts across the disclosure toggle.
  await $('.sidebar-divider[aria-valuenow="'+Math.round((847-12)*.27)+'"]').waitFor();
  // At the compact height the new ranking pushes the timeline below the fold.
  // Also verify the original no-scroll to scroll transition in a taller window.
  assert.equal((await panelGeometry()).scrolling,true);
  await page.setViewportSize({width:847,height:730});
  const collapsed = await panelGeometry();
  await screenshot("fingerprint");
  await $(".fp-match").press("Enter");
  await $(".fp-ranking li").nth(83).waitFor();
  await waitForDisclosures();
  assert.equal(await $(".fp-ranking li").count(),84);
  assert.equal(await $(".fp-top strong:visible").count(),1);
  assert.equal(await $(".fp-top strong").textContent(),await $(".fp-ranking .fp-candidate").first().textContent());
  assert.equal(await $(".fp-ranking .fp-track").count(),84);
  assert.match(await $(".fp-sample-heading").textContent(),/3\/3 有效/);
  assert.ok(await $(".fp-expanded-title").isVisible());
  assert.equal(await $(".fp-sample:visible").count(),3);
  const expanded = await panelGeometry();
  await screenshot("fingerprint-expanded");
  await checkPageScrollbar("light");
  await $(".fp-match").press("Space");
  await waitForDisclosures();
  assert.equal(await $(".fp-ranking li:visible").count(),0);
  const closed = await panelGeometry();
  assert.equal(collapsed.scrolling,false);
  assert.equal(expanded.scrolling,true);
  assert.deepEqual(collapsed.panels[".plugin-bar"],[0,847-12]);
  assert.deepEqual(expanded.panels,collapsed.panels);
  assert.deepEqual(closed,collapsed);
  await dragDivider(55);
  const resized = await panelGeometry();
  assert.equal(resized.panels[".sidebar"][1],collapsed.panels[".sidebar"][1]+55);
  await $(".fp-match").click();
  await waitForDisclosures();
  assert.deepEqual((await panelGeometry()).panels,resized.panels);
  await $(".workspace-scroll:not(.page-scrolling)").waitFor({state:"attached"});
  assert.ok(await $(".fp-ranking").evaluate(list=>{
    list.scrollTop = list.scrollHeight;
    return list.scrollTop > 0 && list.lastElementChild.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1;
  }));
  await panelGeometry();
  assert.equal(await $(".workspace-scroll.page-scrolling").count(),0);
  await $(".fp-match").click();
  await waitForDisclosures();
  assert.deepEqual(await panelGeometry(),resized);
  await divider.press("Enter");
  await $("#classic-scrollbars").evaluate(style=>style.remove());
  await page.setViewportSize({width:1600,height:720});
  await panelGeometry();
  await screenshot("fingerprint-wide");
  await page.setViewportSize({width:340,height:700});
  await screenshot("fingerprint-mobile");
  await $(".fp-match").click();
  await waitForDisclosures();
  const mobileSidebar = await $(".sidebar").boundingBox();
  await $(".workspace-scroll").evaluate(el=>el.scrollTo(0,el.scrollHeight));
  assert.ok(await $(".workspace-scroll").evaluate(el=>el.scrollTop>0 && el.clientHeight>180));
  assert.deepEqual(await $(".sidebar").boundingBox(), mobileSidebar);
  await $(".workspace-scroll").evaluate(el=>el.scrollTo(0,0));
  await $(".fp-match").click();
  await waitForDisclosures();
  await page.setViewportSize({width:847,height:542});
  await $("label[for=modeIntelligence]").click();
  await selectedView.click();
  assert.equal(await $(".model-choice input[type=checkbox]:checked").count(),1);
  assert.ok(await paused.isVisible());
  assert.match(await $(".iq-setup").innerText(),/含 1 个停用账号/);
  await allView.click();
  await $(".iq-levels label").nth(1).click();
  assert.match(await $(".iq-setup").innerText(),/18 次请求/);
  await $(".iq-levels label").last().click();
  assert.match(await $(".iq-setup").innerText(),/36 次请求/);
  await $(".iq-levels label").first().click();
  await screenshot("intelligence-empty");
  await $("body").evaluate(()=>{window.pauseQuiz=true;});
  await $("#intelligenceStart").click();
  await $('#intelligenceStart[data-stopping="true"]').waitFor();
  await page.keyboard.press("Escape");
  await $(".iq-status").getByText(/已停止/).waitFor();
  assert.equal(await $(".mode-switch input:disabled").count(),0);
  assert.equal(intelligenceCalls.length,0);
  await $(".model-search").fill("-");
  await $("label[for=modeCandy]").click();
  assert.ok(await paused.isChecked());
  await paused.uncheck();
  const automaticChoices = $(".model-choice:not(.account-choice) input");
  for (let i=0;i<8;i++) await automaticChoices.nth(i).check();
  assert.equal(await $(".model-checkbox input:checked").count(),8);
  assert.equal(await $(".account-choice input:checked").count(),0);
  await undoSelection.click();
  assert.equal(await $(".model-checkbox input:checked").count(),8);
  assert.ok(!await paused.isChecked());
  assert.match(await $("#notification").textContent(),/最多同时选择 8/);
  await automaticChoices.nth(8).click();
  assert.equal(await automaticChoices.nth(8).isChecked(),false);
  assert.match(await $("#notification").textContent(),/最多同时选择 8/);
  for (let i=7;i>=0;i--) await automaticChoices.nth(i).uncheck();
  assert.equal(await $(".model-checkbox input:checked").count(),0);
  await $(".model-search").fill("beta");
  assert.equal(await $(".model-choice:visible").count(),2);
  await single.locator("input").check();
  await $("label[for=modeIntelligence]").click();
  assert.match(await $(".iq-setup").innerText(),/1 个目标 · 预计 6 次请求/);
  await $("label[for=modeCandy]").click();
  await $(".model-search").fill("自动分配");
  await $(".model-checkbox input").first().check();
  await $(".model-search").fill("");
  await $(".model-edit").first().click();
  await $("#advancedParameters summary").click();
  await waitForDisclosures();
  await screenshot("edit");
  await $("#saveModel").click();
  await $("#modelDialog").waitFor({state:"hidden"});
  await $("#batchSettings").click();
  assert.ok(await $("#batchDialog .primary-button").isDisabled());
  assert.equal(await $("#batchDialog .settings-route").textContent(),"2 个模型");
  assert.equal(await $("#batchDialog :is(select,input[type=number]):disabled").count(),2);
  assert.equal(await $("#modelProtocol,#batchProtocol,#batchProtocolEnabled").count(),0);
  await screenshot("batch");
  await $("#batchEffortEnabled").check();
  assert.ok(await $("#batchDialog .primary-button").isEnabled());
  assert.ok(await $("#batchEffort").isEnabled());
  assert.ok(await $("#batchTemperature").isDisabled());
  await $("#batchEffortEnabled").uncheck();
  assert.ok(await $("#batchDialog .primary-button").isDisabled());
  await page.keyboard.press("Escape");
  waitForBenchmark = Promise.withResolvers();
  await checkButtonHover("#startTest");
  assert.equal(await $("#testRounds, #cacheProbe, #conversationProbe, #probeResults, .experiment-settings").count(),0);
  await checkDisclosureMotion($(".task-info"));
  await $(".task-info > summary").press("Enter");
  await waitForDisclosures();
  assert.ok(await $("#candyQuestion").isVisible());
  await checkDisclosureMotion($(".prompt-disclosure"));
  await $(".task-info > summary").press("Space");
  await waitForDisclosures();
  assert.ok(await $("#candyQuestion").isHidden());
  assert.ok(await $("#copyPrompt").isVisible());
  await $("#startTest").click();
  await $('#startTest[data-stopping="true"]').waitFor();
  assert.equal(await $(".mode-switch input:disabled").count(),0);
  await $("label[for=modePelican]").click();
  assert.ok(await $("#modePelican").isChecked());
  assert.ok(await $("#editPrompt").isEnabled());
  assert.equal(await $("#startTest").getAttribute("data-stopping"),"false");
  await $("#modePelican").press("ArrowRight");
  assert.ok(await $("#modeCandy").isChecked());
  assert.equal(await $("#startTest").getAttribute("data-stopping"),"true");
  assert.ok(await $("#editPrompt").isDisabled());
  const beta = $(".model-choice:not(.account-choice) input").nth(1);
  await beta.uncheck();
  assert.equal(await $("#testRows .test-row").count(),2);
  await $(".model-edit").first().click();
  await $("#modelDialog").waitFor();
  await page.keyboard.press("Escape");
  await $("#batchSettings").click();
  await $("#batchTemperatureEnabled").check();
  await $("#batchTemperature").fill("0.5");
  await $("#batchDialog .primary-button").click();
  await $("#batchDialog").waitFor({state:"hidden"});
  waitForBenchmark.resolve();
  waitForBenchmark = null;
  await $('#startTest[data-stopping="false"]').waitFor();
  assert.deepEqual(benchmarkCalls,["alpha/gpt-demo","beta/claude-example"]);
  assert.ok(temperatures.every(t=>t===undefined));
  await $(".model-search").fill("beta");
  await beta.check();
  await $(".model-search").fill("");
  await $("#runCaption").getByText("2 / 2 完成").waitFor();
  assert.equal(await $(".answer-value").first().textContent(),"21");
  const detail = $("#resultDialog");
  await $("#testRows .test-row:has(.target-source:has-text('alpha')) .row-actions button").first().click();
  await checkProviderLogo(detail);
  assert.equal(await detail.locator(".detail-verdict").innerText(),"正确");
  assert.ok(await detail.locator(".detail-cost").isHidden());
  assert.doesNotMatch(await detail.innerText(),/— USD/);
  assert.match(await detail.locator(".detail-usage").innerText(),/含缓存 200/);
  await screenshot("detail-candy");
  await page.keyboard.press("Escape");
  const runs = $(".tl-run");
  const candy = $('.tl-run[data-kind="candy"]');
  await candy.first().waitFor();
  assert.equal(await candy.count(),1);
  const originalRun = await candy.first().getAttribute("data-id");
  // Three independent starts, never three automatic rounds from one click.
  for (const trigger of ["button","shortcut"]) {
    const previous = await candy.count();
    if (trigger==="button") await $("#startTest").click();
    else await $("#startTest").press("Control+Enter");
    await candy.nth(previous).waitFor();
    await $('#startTest[data-stopping="false"]').waitFor();
    assert.equal(benchmarkCalls.length,(previous+1)*2);
  }
  assert.deepEqual(benchmarkCalls,["alpha/gpt-demo","beta/claude-example","alpha/gpt-demo","beta/claude-example","alpha/gpt-demo","beta/claude-example"]);
  assert.deepEqual(temperatures,[undefined,undefined,0.5,undefined,0.5,undefined]);
  assert.equal(await candy.last().getAttribute("data-id"),originalRun);
  assert.equal(await candy.locator(".tl-kind small").count(),0);
  assert.equal(await runs.count(),3);
  assert.equal(await $('.tl-run:not([data-kind="candy"])').count(),0);
  assert.equal(await $(".row-speed").count(),2);
  assert.ok((await $(".row-speed").allTextContents()).every(text=>/^\d+ token\/秒$/.test(text)));
  assert.deepEqual(await $(".result-metrics").first().locator("dt").allTextContents(),["总耗时","首字延迟","输出速率","Token 用量","缓存命中"]);
  assert.equal(await $(".row-cost:visible").count(),0);
  assert.equal(await $(".row-model .row-history").count(),0);
  assert.equal(await $(".result-recent .row-history:visible").count(),2);
  assert.equal(await $(".overview-stat").count(),1);
  assert.equal(await $(".row-cache").first().textContent(),"50.0%");
  assert.equal(await $(".result-recent .average-sparkline").count(),2);
  assert.equal(await $(".result-outcome .verdict[data-state=correct]").count(),2);
  assert.doesNotMatch(await $(".row-model-info small").first().textContent(),/\//);
  await screenshot("results");
  await leaderboard.getByText("正确率 100%").nth(1).waitFor();
  await checkRankingColumns();
  await leaderboard.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await screenshot("ranking-candy");
  await divider.press("End");
  assert.equal(await sidebarWidth(),Number(await divider.getAttribute("aria-valuemax")));
  await screenshot("results-wide-sidebar");
  await divider.press("Home");
  assert.equal(await sidebarWidth(),192);
  await screenshot("results-narrow-sidebar");
  await divider.press("Enter");
  await $("#exportTest").click();
  await $("#notification").getByText(/下载文件夹/).waitFor();
  await $("label[for=modePelican]").click();
  assert.match(await $("#benchmarkPrompt").textContent(),/SVG/);
  assert.equal(await $(".answer-value").count(),0);
  await $("body").evaluate((_,id)=>{window.holdDrawing=id;},SVG_BENCHMARK.id);
  await $("#startTest").click();
  const loadingDrawing = $("#svgResults .svg-result-card:has(.target-source:has-text('alpha')) .svg-result-open").first();
  await loadingDrawing.getByText("正在绘制 · 已接收 0 字符").waitFor();
  const liveThumbnail = loadingDrawing.locator(".svg-result-preview");
  const dots = liveThumbnail.locator("drawing-dots");
  const compareFrames = () => dots.evaluate(async field=>{
    const canvas = field.querySelector("canvas");
    const { x, y } = field;
    for (let frame = 0; frame < 8; frame++) await new Promise(requestAnimationFrame);
    return {
      rendered:canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data.some(value=>value !== 0),
      changed:Math.hypot(field.x - x, field.y - y) > 0.01,
    };
  });
  await loadingDrawing.hover();
  await screenshot("drawing-dot-field");
  assert.deepEqual(await compareFrames(),{rendered:true,changed:true});
  await page.emulateMedia({reducedMotion:"reduce"});
  await dots.evaluate(async field=>{
    for (let frame = 0; field.frame && frame < 30; frame++) await new Promise(requestAnimationFrame);
  });
  assert.equal(await dots.evaluate(field=>field.frame),0);
  assert.deepEqual(await compareFrames(),{rendered:true,changed:false});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await loadingDrawing.click();
  const drawingDialog = $("#svgDetailDialog");
  const settleDrawing = () => drawingDialog.evaluate(async dialog=>{
    await Promise.all(dialog.getAnimations().map(a=>a.finished));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  const codeTab = drawingDialog.getByRole("button",{name:"查看 SVG 源码",exact:true});
  const previewTab = drawingDialog.getByRole("button",{name:"预览",exact:true});
  await drawingDialog.getByText("等待模型响应").waitFor();
  await settleDrawing();
  await checkProviderLogo(drawingDialog);
  const emptyBounds = await drawingDialog.boundingBox();
  const drawingRow = $("#testRows .test-row:has(.target-source:has-text('alpha'))");
  const spinner = drawingRow.locator('.verdict[data-state="running"] .verdict-spinner');
  const rotation = await spinner.evaluateHandle(async icon => {
    const animation = icon.getAnimations().find(item => item.animationName === "spin");
    await animation.ready;
    return { animation, start:animation.currentTime };
  });
  await $("body").evaluate(()=>window.thinkDrawing());
  await drawingDialog.getByText("模型正在思考").waitFor();
  await $("body").evaluate(()=>window.startDrawing());
  await drawingDialog.getByText("正在绘制 SVG").waitFor();
  await drawingDialog.getByText("已接收 42 字符",{exact:true}).waitFor();
  await loadingDrawing.getByText("正在绘制 · 已接收 42 字符").waitFor({state:"attached"});
  assert.equal(await loadingDrawing.locator(".svg-preview-rate").textContent(),"");
  assert.ok(await $(".drawing-zoom").isHidden());
  assert.doesNotMatch(await $("#svgDetailModel").innerText(),/gpt-demo/);
  await screenshot("drawing-loading");
  await codeTab.click();
  assert.equal((await $("#svgDetailCode").textContent()).length,42);
  assert.ok(await $("#svgDetailPreview").isHidden());
  assert.ok(await drawingDialog.getByRole("button",{name:"复制 SVG 源码"}).isEnabled());
  await previewTab.click();
  const answer = await drawingRow.locator(".answer-value").elementHandle();
  await $("body").evaluate(async ()=>{
    // Leave enough time between the two chunks to exceed the rate's sampling floor.
    await new Promise(resolve=>setTimeout(resolve,300));
    window.continueDrawing();
  });
  await drawingDialog.getByText("已接收 60 字符",{exact:true}).waitFor();
  await loadingDrawing.getByText("正在绘制 · 已接收 60 字符").waitFor({state:"attached"});
  assert.match(await loadingDrawing.locator(".svg-preview-rate").textContent(),/^约 (?:<1|[1-9][0-9,]*) t\/s$/);
  assert.equal(await dots.count(),1);
  assert.ok(await answer.evaluate(el=>el.isConnected), "Partial SVG chunks should keep the existing status");
  await answer.dispose();
  await $("body").evaluate(()=>window.completeSvg());
  await liveThumbnail.locator("img").waitFor({state:"attached"});
  assert.equal(await dots.count(),0);
  await drawingRow.getByText("SVG 已生成").waitFor({state:"attached"});
  await $("#svgDetailPreview img").waitFor();
  assert.ok(await spinner.evaluate(async (icon, {animation,start}) => {
    const timing = animation.effect.getTiming();
    if (getComputedStyle(icon).animationTimingFunction !== "linear" || timing.iterations !== Infinity) return false;
    const remaining = timing.duration - (animation.currentTime - start);
    if (remaining > 0) await new Promise(resolve=>setTimeout(resolve, remaining + 50));
    return icon.getAnimations().includes(animation) && animation.currentTime - start >= timing.duration;
  }, rotation), "One continuous rotation must span reasoning, streamed SVG and clock updates");
  await rotation.dispose();
  await $("body").evaluate(()=>window.finishDrawing());
  await $("#svgDetailPreview img").waitFor();
  await drawingDialog.getByText("已生成",{exact:true}).waitFor();
  await spinner.waitFor({ state:"detached" });
  assert.deepEqual(await drawingDialog.boundingBox(),emptyBounds);
  assert.ok(await $(".drawing-zoom").isVisible());
  await screenshot("drawing-done");
  await codeTab.click();
  assert.match(await $("#svgDetailCode").textContent(),/<\/svg>$/);
  await screenshot("drawing-code");
  await page.keyboard.press("Escape");
  await drawingDialog.waitFor({state:"hidden"});
  await $("#svgResults .svg-result-preview img").nth(1).waitFor();
  assert.deepEqual(temperatures.slice(-2),[0.5,undefined]);
  const art = $('.tl-run[data-kind="pelican"]');
  await art.waitFor();
  const stars = $("#svgResults .drawing-rating");
  const firstStars = $("#svgResults .drawing-meta:has-text('alpha') .drawing-rating");
  const secondStars = $("#svgResults .drawing-meta:has-text('beta') .drawing-rating");
  const scores = leaderboard.locator(".rank-value strong");
  const switchBoard = text=>leaderboard.getByRole("button",{name:text}).click();
  assert.equal(await stars.locator("button").count(),10);
  await firstStars.locator("button").nth(3).hover();
  assert.equal(await firstStars.locator(".lit").count(),4);
  await firstStars.locator("button").nth(3).click();
  await leaderboard.getByText("4.0",{exact:true}).waitFor();
  await firstStars.locator("button").nth(3).press("ArrowRight");
  await leaderboard.getByText("5.0",{exact:true}).waitFor();
  await secondStars.evaluate(group=>{
    for (const index of [0,3,1,2]) group.children[index].click();
  });
  await leaderboard.getByText("3.0",{exact:true}).waitFor();
  assert.deepEqual(await scores.allTextContents(),["5.0","3.0"]);
  assert.deepEqual(await leaderboard.locator(".rank-source").allTextContents(),["alpha","beta"]);
  assert.deepEqual(await leaderboard.locator(".rank-account").allTextContents(),["自动分配","自动分配"]);
  await switchBoard("历史总榜");
  await leaderboard.locator('table[aria-label="历史总榜"]').waitFor();
  assert.deepEqual(await scores.allTextContents(),["5.0","3.0"]);
  await screenshot("ranking-art");
  await switchBoard("本次参与");
  await leaderboard.locator(".rank-info summary").press("Enter");
  await waitForDisclosures();
  await leaderboard.getByText(/每张图可评/).waitFor();
  await leaderboard.locator(".rank-info summary").press("Space");
  await waitForDisclosures();
  assert.equal(benchmarkCalls.length,8);
  assert.ok(await $("#resultOverview").isHidden());
  assert.equal(await $("#testRows .verdict[data-state=unscored]").count(),0);
  assert.doesNotMatch(await $(".workspace").innerText(),/需核对|不自动评分/);
  const strip = $("#testRows .row-history").first();
  assert.doesNotMatch(await strip.getAttribute("aria-label"),/需核对/);
  await strip.locator(".history-cell").first().hover();
  await $("#historyTip:popover-open").waitFor();
  assert.doesNotMatch(await $("#historyTip").innerText(),/需核对/);
  await $("#testRows .row-actions button").first().press("Shift+Tab");
  await $("#historyTip .history-tip-head").getByText("绘图历史").waitFor();
  assert.doesNotMatch(await $("#historyTip").innerText(),/需核对/);
  await $("#testRows .row-actions button").first().click();
  await $("#resultDialog").waitFor();
  assert.doesNotMatch(await $("#resultDialog").innerText(),/需核对/);
  await screenshot("detail-art");
  await page.keyboard.press("Escape");
  await $("#svgResults").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await screenshot("svg");
  const firstDrawing = $("#svgResults .svg-result-open").first();
  const checkDrawingTransition = async (control,target,growing) => {
    assert.ok(await control.evaluate((button,{target,growing})=>{
      const el = document.querySelector(target);
      button.click();
      const motion = el.getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.transform));
      if (!motion) return false;
      motion.pause();
      const widths = [0,.5,1].map(t=>{
        motion.currentTime = motion.effect.getTiming().duration*t;
        return el.getBoundingClientRect().width;
      });
      motion.finish();
      if (!growing) widths.reverse();
      return widths[0] < widths[1] && widths[1] < widths[2];
    },{target,growing}),target+" must scale smoothly");
  };
  await checkDrawingTransition(firstDrawing,"#svgDetailDialog",true);
  await settleDrawing();
  await checkDrawingTransition(drawingDialog.getByRole("button",{name:"放大",exact:true}),"#svgDetailPreview img",true);
  await checkDrawingTransition(drawingDialog.getByRole("button",{name:"缩小",exact:true}),"#svgDetailPreview img",false);
  await checkDrawingTransition(drawingDialog.locator("[data-close-dialog]"),"#svgDetailDialog",false);
  await drawingDialog.waitFor({state:"hidden"});
  assert.ok(await firstDrawing.evaluate(el=>el===document.activeElement));
  await firstDrawing.evaluate(el=>{
    el.click();
    document.querySelector("#svgDetailDialog [data-close-dialog]").click();
  });
  await drawingDialog.waitFor({state:"hidden"});
  assert.ok(await firstDrawing.evaluate(el=>el===document.activeElement));
  await page.emulateMedia({reducedMotion:"reduce"});
  await firstDrawing.click();
  assert.ok(await drawingDialog.evaluate(el=>el.open && !el.getAnimations().length));
  await drawingDialog.press("Equal");
  assert.ok(await $("#svgDetailPreview img").evaluate(el=>!el.getAnimations().length));
  await page.keyboard.press("Escape");
  await drawingDialog.waitFor({state:"hidden"});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.setViewportSize({width:360,height:670});
  await $("#svgResults").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await screenshot("svg-narrow");
  await page.setViewportSize({width:847,height:542});
  await $("#svgResults input").first().check();
  await $("#svgResults input").nth(1).check();
  await $("#svgCompareButton").click();
  await $("#svgCompareDialog .svg-detail-preview img").nth(1).waitFor();
  await checkProviderLogo($("#svgCompareDialog .svg-result-model:has(.target-source:has-text('alpha'))"));
  await screenshot("svg-compare");
  await page.keyboard.press("Escape");
  await $("label[for=modeCandy]").click();
  assert.equal(await $(".answer-value").first().textContent(),"21");
  assert.equal(await $("#svgResults .svg-result-preview img").count(),0);
  await $("#clearTest").click();
  assert.equal(await $(".answer-value").count(),0);
  await candy.last().locator("summary").press("Enter");
  await candy.last().locator(".tl-answer").nth(1).waitFor();
  await waitForDisclosures();
  assert.ok(await candy.last().evaluate(async row=>{
    const start = row.offsetHeight;
    const header = row.querySelector(".tl-summary");
    header.click();
    const animation = row.querySelector(".tl-reveal").getAnimations()[0];
    if (!animation) return false;
    animation.pause();
    animation.currentTime = 100;
    const mid = row.offsetHeight;
    header.click();
    await animation.finished;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return header.offsetHeight < mid && mid < start && row.open && row.offsetHeight === start;
  }));
  assert.deepEqual(await candy.last().locator(".tl-answer").allTextContents(),["21","21"]);
  const held = await candy.last().elementHandle();
  fixtures.push("new/refresh-demo");
  await $(".model-search").fill("refresh-demo");
  await $("#refresh").click();
  await $('.model-choice[data-provider="new"]').waitFor();
  assert.equal(await $(".model-search").inputValue(),"refresh-demo");
  assert.ok(await held.evaluate(row=>row.open && row.isConnected));
  assert.equal(await $(".picked-count").textContent(),"2");
  await $(".model-search").fill("");
  await filterButton.click();
  await choice("new").click();
  await choice("refresh-demo").click();
  await choice("关闭筛选").click();
  await $("#refresh").click();
  await $("#refresh:not([aria-busy])").waitFor();
  assert.equal(await $(".model-choice:visible").count(),1);
  assert.equal(await $(".model-choice:visible").getAttribute("data-provider"),"new");
  assert.equal(await $(".picked-count").textContent(),"2");
  await filterButton.click();
  assert.equal(await choice("refresh-demo").getAttribute("aria-pressed"),"true");
  await choice("重置").click();
  await choice("关闭筛选").click();
  await $(".timeline").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
  await checkTimelineLayout();
  await screenshot("timeline-light");
  await candy.last().locator(".tl-summary").press("Space");
  await $(".workspace-scroll").evaluate(el=>el.scrollTo(0,0));
  await $("label[for=modePelican]").click();
  await $("#svgResults .svg-result-preview img").nth(1).waitFor();
  // Old snapshots had random measurement IDs. Exact matching still restores
  // per-account scores, including when two providers returned identical SVG.
  await page.goto("about:blank");
  const oldStateFile = join(dir,"state.json");
  const oldState = JSON.parse(await readFile(oldStateFile,"utf8"));
  const oldResults = JSON.parse(oldState["apicheck.compareResults.v1"]);
  for (const result of oldResults.results) result.measurementId = crypto.randomUUID();
  oldState["apicheck.compareResults.v1"] = JSON.stringify(oldResults);
  await writeFile(oldStateFile,JSON.stringify(oldState));
  await page.goto("http://localhost:3456/?theme=dark");
  await $("body.ready").waitFor();
  assert.equal(await $("html").getAttribute("data-theme"),"dark");
  assert.ok(await $("#modePelican").isChecked());
  await firstStars.locator('[aria-pressed="true"][aria-label="5 星"]').waitFor();
  await secondStars.locator('[aria-pressed="true"][aria-label="3 星"]').waitFor();
  await page.setViewportSize({width:360,height:670});
  await screenshot("narrow");
  await $("label[for=modeIntelligence]").click();
  await screenshot("intelligence-small");
  await page.setViewportSize({width:847,height:620});
  assert.match(await $(".iq-setup").innerText(),/12 次请求/);
  waitForIntelligence = Promise.withResolvers();
  await checkButtonHover("#intelligenceStart");
  await $("#intelligenceStart").press("Control+Enter");
  await $('.sidebar[data-running="true"]').waitFor();
  assert.equal(await $(".mode-switch input:disabled").count(),0);
  await $("label[for=modePelican]").click();
  assert.equal(await $("#svgResults .svg-result-preview img").count(),2);
  assert.equal(await $("#startTest").getAttribute("data-stopping"),"false");
  await $("label[for=modeIntelligence]").click();
  assert.equal(await $("#intelligenceStart").getAttribute("data-stopping"),"true");
  assert.ok(await $(".iq-levels input").first().isDisabled());
  await $(".model-search").fill("beta");
  await beta.uncheck();
  assert.match(await $(".iq-setup").innerText(),/下次 1 个目标/);
  await beta.check();
  await $(".model-search").fill("");
  waitForIntelligence.resolve();
  waitForIntelligence = null;
  const iq = $("#intelligenceView");
  await iq.getByText(/本轮完成/).waitFor();
  assert.equal(intelligenceCalls.length,12);
  assert.deepEqual(intelligenceCalls.filter(c=>c.model===fixtures[0]).map(c=>c.prompt),intelligenceCalls.filter(c=>c.model===fixtures[1]).map(c=>c.prompt));
  assert.deepEqual(await iq.locator(".iq-grade").allTextContents(),["66.7 分","50 分"]);
  assert.equal(await iq.locator(".iq-series").count(),2);
  await iq.locator(".iq-entry").first().click();
  assert.equal(await iq.locator(".iq-series").count(),1);
  await iq.locator(".iq-entry").first().press("Enter");
  await iq.locator(".iq-entry").first().hover();
  assert.deepEqual(await iq.locator(".iq-radar tspan").allTextContents(),["1/1","1/1","0/1","1/1","1/1","0/1"]);
  assert.equal(await iq.locator('.iq-series[opacity="0.16"]').count(),1);
  await screenshot("intelligence-dark");
  await iq.locator(".iq-review input").check();
  assert.equal(await iq.locator(".iq-question:visible").count(),5);
  await iq.locator(".iq-question summary").first().click();
  assert.equal(await iq.locator(".iq-response:visible").count(),2);
  await divider.press("End");
  await screenshot("intelligence-resized");
  await divider.press("Enter");
  await page.setViewportSize({width:847,height:542});
  await page.goto("http://localhost:3456/?theme=dark");
  await $("body.ready").waitFor();
  assert.equal(await $(".model-checkbox input:checked").count(),2);
  await $("#svgResults .svg-result-preview img").nth(1).waitFor();
  await screenshot("restored");
  await firstStars.locator('button[aria-pressed="true"][aria-label="5 星"]').waitFor();
  await secondStars.locator('button[aria-pressed="true"][aria-label="3 星"]').waitFor();
  await leaderboard.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await screenshot("ranking-restored");
  const beforeUndoCalls=benchmarkCalls.length;
  await selectedView.click();
  await $("#modelsList .model-choice:visible input").first().uncheck();
  assert.equal(await $("#svgResults .svg-result-preview img").count(),1);
  await screenshot("undo-dark");
  await undoSelection.click();
  await $("#svgResults .svg-result-preview img").nth(1).waitFor();
  assert.ok(await undoNotice.isHidden());
  assert.equal(benchmarkCalls.length,beforeUndoCalls);
  await allView.click();
  await art.waitFor();
  assert.deepEqual(await runs.evaluateAll(rows=>rows.map(r=>r.dataset.kind)),["pelican"]);
  const iqEntry = $('.tl-run[data-kind="intelligence"]');
  await $("label[for=modeIntelligence]").click();
  await iq.getByText(/最近一次/).waitFor();
  assert.match(await iq.locator(".iq-status").textContent(),/已结束 · 已保存 12 \/ 12 道作答/);
  assert.equal(await iq.locator(".iq-series").count(),2);
  await iqEntry.locator(".tl-summary").click();
  await iqEntry.locator(".iq-series").nth(1).waitFor({state:"attached"});
  assert.equal(await iqEntry.locator(".iq-question").count(),6);
  await leaderboard.getByText("66.7",{exact:true}).waitFor();
  await checkRankingColumns();
  assert.equal(intelligenceCalls.length,12);
  await iqEntry.locator(".tl-summary").click();
  assert.equal(await $(".tl-archive").count(),0);
  assert.equal(await $(".tl-header h2").innerText(),"测试时间线");
  await $("label[for=modePelican]").click();
  await art.locator(".tl-summary").click();
  await art.locator(".tl-art img").nth(1).waitFor();
  assert.doesNotMatch(await art.innerText(),/需核对/);
  assert.equal(await art.locator(".tl-target-head span").count(),0);
  const pastStars = art.locator(".drawing-rating").first();
  assert.equal(await pastStars.getAttribute("data-rating"),await firstStars.getAttribute("data-rating"));
  await pastStars.locator('button[aria-label="5 星"]').click();
  await leaderboard.getByText("待评分").waitFor();
  assert.equal(await firstStars.locator('[aria-pressed="true"]').count(),0);
  await pastStars.locator('button[aria-label="2 星"]').click();
  await leaderboard.getByText("2.0",{exact:true}).waitFor();
  assert.deepEqual(await scores.allTextContents(),["3.0","2.0"]);
  assert.equal(await firstStars.locator('[aria-pressed="true"]').getAttribute("aria-label"),"2 星");
  const preview = art.locator("button.tl-art").first();
  const stage = $("#svgDetailPreview");
  const picture = stage.locator("img");
  const zoomIn = $('#svgDetailDialog button[aria-label="放大"]');
  const zoomValue = $('#svgDetailDialog button[aria-label="适应窗口"]');
  const callsBeforeZoom = benchmarkCalls.length;
  await preview.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await screenshot("history-preview");
  await preview.press("Enter");
  await picture.waitFor();
  await settleDrawing();
  await picture.evaluate(img=>img.decode());
  assert.ok((await picture.getAttribute("src")).startsWith("data:image/svg+xml"));
  assert.equal(await $("#svgDetailHeading").textContent(),"gpt-demo");
  assert.match(await $("#svgDetailHeading").getAttribute("title"),/alpha\/gpt-demo/);
  assert.match(await $("#svgDetailModel").innerText(),/^alpha · 自动分配/);
  assert.match(await $("#svgDetailCode").textContent(),/circle/);
  assert.equal(await zoomValue.textContent(),"100%");
  await zoomIn.click();
  assert.equal(await zoomValue.textContent(),"125%");
  await zoomIn.press("Equal");
  assert.equal(await zoomValue.textContent(),"150%");
  await zoomValue.click();
  await picture.dblclick();
  assert.equal(await zoomValue.textContent(),"200%");
  const offset = await stage.evaluate(el=>[el.scrollLeft,el.scrollTop]);
  assert.ok(offset.every(v=>v>0));
  const box = await stage.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+42,box.y+box.height/2+30,{steps:4});
  await page.mouse.up();
  assert.ok(await stage.evaluate((el,[x,y])=>el.scrollLeft<x-30 && el.scrollTop<y-20,offset));
  await screenshot("history-zoom");
  await page.keyboard.press("Escape");
  await $("#svgDetailDialog").waitFor({state:"hidden"});
  assert.ok(await preview.evaluate(el=>el===document.activeElement));
  await art.locator(".tl-art").nth(1).click();
  await picture.waitFor();
  assert.equal(await $("#svgDetailHeading").textContent(),"claude-example");
  assert.match(await $("#svgDetailHeading").getAttribute("title"),/beta\/claude-example/);
  assert.match(await $("#svgDetailModel").innerText(),/^beta · 自动分配/);
  assert.equal(await zoomValue.textContent(),"100%");
  await page.setViewportSize({width:360,height:670});
  await screenshot("history-zoom-mobile");
  await $("#svgDetailDialog [data-close-dialog]").click();
  await drawingDialog.waitFor({state:"hidden"});
  await page.setViewportSize({width:847,height:542});
  await $("#svgResults .svg-result-open").first().click();
  await picture.waitFor();
  assert.equal(await zoomValue.textContent(),"100%");
  await page.keyboard.press("Escape");
  await drawingDialog.waitFor({state:"hidden"});
  assert.equal(benchmarkCalls.length,callsBeforeZoom);
  await art.locator(".tl-summary").click();
  const pastMatch = $('.tl-run[data-kind="fingerprint"]');
  await $("label[for=modeFingerprint]").click();
  await pastMatch.locator(".tl-summary").click();
  assert.equal(await runs.count(),1);
  await waitForDisclosures();
  await checkDisclosureMotion(pastMatch.locator(".tl-sub").first());
  await pastMatch.locator(".tl-sub summary").click();
  await waitForDisclosures();
  await pastMatch.locator(".fp-ranking li").nth(83).waitFor();
  await $(".timeline").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
  await checkTimelineLayout();
  await screenshot("timeline-dark");
  await checkPageScrollbar("dark");
  await page.setViewportSize({width:360,height:670});
  await $(".timeline").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
  await checkTimelineLayout();
  await screenshot("timeline-narrow");
  await filterButton.click();
  await screenshot("model-filters-dark-narrow");
  assert.ok(await panel.evaluate(el=>{
    const bounds=el.getBoundingClientRect();
    return bounds.right<=innerWidth && bounds.bottom<=innerHeight && el.scrollWidth<=el.clientWidth;
  }));
  await page.mouse.click(2,2);
  await panel.waitFor({state:"hidden"});
  await $(".account-choice:has(.paused) .model-edit").first().click();
  await $("#pricingParameters summary").click();
  await waitForDisclosures();
  await $("#pricingParameters summary").hover();
  await screenshot("settings-dark-narrow");
  await page.keyboard.press("Escape");
  await $("#batchSettings").click();
  await $("#batchTemperatureEnabled").check();
  await screenshot("batch-dark-narrow");
  await page.keyboard.press("Escape");
  await page.setViewportSize({width:847,height:542});
  await page.goto("http://localhost:3456/?theme=dark");
  await $("body.ready").waitFor();
  await $("label[for=modeFingerprint]").click();
  await paused.check();
  await $(".fp-match").waitFor();
  await $(".fp-match").click();
  await $(".fp-ranking li").nth(83).waitFor();
  await waitForDisclosures();
  // Simulate a long history so a collapsed ranking cannot hide a jump by
  // clamping the scroll position to the bottom of a short page.
  await $(".timeline").evaluate(panel=>{
    panel.style.minHeight="1200px";
    window.holdSample=true;
  });
  const routes = () => $(".fp-card .fp-source").allTextContents();
  const originalRoutes = await routes();
  assert.equal(originalRoutes.length,3);
  const retryCard = $(".fp-card:has(.result-paused)");
  const retryButton = retryCard.locator(".fp-retry");
  const retryY = async () => (await retryButton.boundingBox()).y;
  await retryCard.evaluate(card=>{
    card.scrollIntoView({block:"start",behavior:"instant"});
    card.closest(".workspace-scroll").scrollTop+=260;
  });
  const stickyY = await retryY();
  assert.ok(stickyY > (await retryCard.boundingBox()).y + 200);
  await retryButton.click();
  await live.waitFor();
  assert.deepEqual(await routes(),originalRoutes);
  assert.ok(Math.abs(await retryY()-stickyY)<=1);
  assert.equal(await activeSamples.count(),3);
  assert.ok(await retryCard.locator('[role="progressbar"]').evaluateAll(tiles=>tiles.length===3 && tiles.every(tile=>{
    const bounds = tile.getBoundingClientRect();
    return bounds.top>=document.querySelector(".plugin-bar").getBoundingClientRect().bottom && bounds.bottom<=innerHeight;
  })));
  assert.match(await $(".fp-estimate").textContent(),/本轮 1 个目标 · 计划 3 次采样/);
  assert.ok(await retryButton.isDisabled());
  assert.equal(await $(".fp-retry:enabled").count(),2);
  assert.equal(await $(".mode-switch input:disabled").count(),0);
  await page.setViewportSize({width:360,height:670});
  await live.scrollIntoViewIfNeeded();
  await screenshot("sampling-dark");
  await $(".fp-retry").last().click();
  await activeSamples.nth(5).waitFor();
  assert.equal(await $(".fp-retry:enabled").count(),1);
  assert.match(await $(".fp-estimate").textContent(),/本轮 2 个目标 · 计划 6 次采样/);
  await page.keyboard.press("Escape");
  await $(".fp-status").getByText(/已停止/).waitFor();
  assert.equal(await activeSamples.count(),0);
  await $(".fp-ranking li").nth(83).waitFor();
  assert.equal(await $(".fp-ranking li").count(),84);
  assert.equal(await $(".model-checkbox input:checked").count(),3);
  // Retry the following route with the previous route's ranking scrolled.
  await page.setViewportSize({width:847,height:542});
  const ranking = retryCard.locator(".fp-ranking");
  await ranking.evaluate(table=>table.scrollTop=160);
  const lastRetry = $(".fp-retry").last();
  await lastRetry.evaluate(button=>button.scrollIntoView({block:"center",behavior:"instant"}));
  const lastY = (await lastRetry.boundingBox()).y;
  await lastRetry.click();
  await live.waitFor();
  assert.deepEqual(await routes(),originalRoutes);
  assert.equal(await $(".fp-next").count(),0);
  assert.ok(Math.abs((await lastRetry.boundingBox()).y-lastY)<=1);
  assert.equal(await ranking.evaluate(table=>table.scrollTop),160);
  await $(".workspace-scroll").evaluate(root=>root.scrollTop=0);
  await $("body").evaluate(()=>window.emitCount(280));
  await $('.fp-sample[aria-valuenow="280"]').waitFor();
  await page.keyboard.press("Escape");
  await $(".fp-status").getByText(/已停止/).waitFor();
  assert.equal(await $(".workspace-scroll").evaluate(root=>root.scrollTop),0);
  assert.equal(await ranking.evaluate(table=>table.scrollTop),160);
  await $("#fingerprintStart").click();
  await activeSamples.nth(8).waitFor();
  assert.deepEqual(await $(".fp-card").evaluateAll(cards=>cards.map(card=>card.querySelectorAll('[role="progressbar"]').length)),[3,3,3]);
  await screenshot("sampling-parallel");
  await page.keyboard.press("Escape");
  await $(".fp-status").getByText(/已停止/).waitFor();
  assert.equal(await activeSamples.count(),0);
  await page.setViewportSize({width:360,height:670});
  const stateFile = join(dir,"state.json");
  const raw = await readFile(stateFile,"utf8");
  assert.doesNotMatch(raw,/via-host|apiKey|实验账号|研究组|example\.org/);
  const state = JSON.parse(raw);
  const history = JSON.parse(state["apicheck.fingerprints.v1"]);
  const old = Object.values(history)[0];
  assert.equal(old.candidates.length,84);
  old.candidates = old.candidates.slice(0,5);
  old.decision="partial";
  old.used=2;
  for (const entry of old.candidates) entry.probability=null;
  delete old.completeRanking;
  state["apicheck.fingerprints.v1"] = JSON.stringify(history);
  await writeFile(stateFile,JSON.stringify(state));
  await page.goto("http://localhost:3456/?theme=dark");
  await $("body.ready").waitFor();
  await $("label[for=modeFingerprint]").click();
  assert.ok(await paused.isChecked(), "restore the pinned account without reselecting it");
  await $(".fp-match").click();
  await $(".fp-ranking li").nth(4).waitFor();
  assert.equal(await $(".fp-ranking li").count(),5);
  assert.match(await $(".fp-expanded-title").textContent(),/仅保存前 5 名/);
  assert.match(await $(".fp-score").textContent(),/部分样本 2\/3/);
  assert.equal(await $(".fp-disclosure").getAttribute("data-tone"),"neutral");
  assert.equal(await $(".fp-ranking .fp-track, .fp-ranking .fp-percent").count(),0);
  await screenshot("partial-narrow");
  await page.setViewportSize({width:847,height:610});
  await $("label[for=modeCandy]").click();
  const question = "21 是质数吗？\n只回答是或否。";
  const drawing = "请画一只小鸟，只返回完整的 SVG。";
  await $("#editPrompt").click();
  await $("#promptInput").waitFor();
  assert.equal(await $("#promptInput").inputValue(),BENCHMARK.prompt);
  await $("#promptInput").fill("   ");
  assert.ok(await $("#savePrompt").isDisabled());
  await $("#promptInput").fill("a".repeat(32001));
  assert.ok(await $("#savePrompt").isDisabled());
  await $("#promptInput").fill(question);
  await screenshot("prompt-editor");
  await page.keyboard.press("Escape");
  await $("#promptDialog").waitFor({state:"hidden"});
  assert.equal(await $("#benchmarkPrompt").textContent(),BENCHMARK.prompt);
  await $("#editPrompt").click();
  await $("#promptInput").fill(question);
  const callCount=benchmarkCalls.length;
  await $("#promptInput").press("Control+Enter");
  await $("#promptDialog").waitFor({state:"hidden"});
  assert.equal(benchmarkCalls.length,callCount);
  assert.equal(await $("#benchmarkPrompt").textContent(),question);
  await $(".task-info > summary").click();
  assert.equal(await $(".custom-prompt").innerText(),question);
  assert.ok(await $("#candyQuestion").isHidden());
  assert.equal(await $(".verdict[data-state=correct]").count(),0);
  const customTargets = await $(".model-checkbox input:checked").count();
  await $("#startTest").click();
  await $('.verdict[data-state="unscored"]').nth(customTargets-1).waitFor();
  assert.equal(await $(".verdict[data-state=correct]").count(),0);
  await candy.first().locator(".tl-kind small").getByText("自定义").waitFor();
  assert.doesNotMatch(await $("#resultOverview").innerText(),/正确|错误/);
  assert.match(await candy.first().locator(".tl-outcome").textContent(),/需核对/);
  await candy.first().locator(".tl-summary").click();
  await candy.first().getByText("本次提示词").click();
  assert.equal(await candy.first().locator(".tl-detail > .tl-sub pre").textContent(),question);
  await $("label[for=modePelican]").click();
  await $("#editPrompt").click();
  assert.equal(await $("#promptInput").inputValue(),SVG_BENCHMARK.prompt);
  await $("#promptInput").fill(drawing);
  await $("#savePrompt").click();
  await $("#promptDialog").waitFor({state:"hidden"});
  assert.equal(await $("#svgResults .svg-result-preview img").count(),0);
  await $("#startTest").click();
  await $("#svgResults .svg-result-preview img").nth(customTargets-1).waitFor();
  await $('.tl-run[data-kind="pelican"] .tl-kind small').getByText("自定义").waitFor();
  await stars.nth(customTargets-1).waitFor();
  assert.equal(await stars.locator('[aria-pressed="true"]').count(),0);
  await leaderboard.getByText("待评分").first().waitFor();
  await switchBoard("历史总榜");
  assert.deepEqual(await scores.allTextContents(),["3.0","2.0"]);
  await page.goto("http://localhost:3456/?theme=light");
  await $("body.ready").waitFor();
  await $("#svgResults .svg-result-preview img").nth(1).waitFor();
  assert.equal(await $("#benchmarkPrompt").textContent(),drawing);
  await $("label[for=modeCandy]").click();
  assert.equal(await $("#benchmarkPrompt").textContent(),question);
  await page.setViewportSize({width:360,height:670});
  await $("#editPrompt").click();
  await $("#resetPrompt").click();
  assert.equal(await $("#promptInput").inputValue(),BENCHMARK.prompt);
  await screenshot("prompt-mobile");
  await $("#savePrompt").click();
  await $("#promptDialog").waitFor({state:"hidden"});
  assert.equal(await $("#benchmarkPrompt").textContent(),BENCHMARK.prompt);
  await $("label[for=modePelican]").click();
  assert.equal(await $("#benchmarkPrompt").textContent(),drawing);
  const timeline = createTimeline(dir,async()=>({}));
  const previousCount = (await timeline.list(null,"candy")).count;
  for (let i=0; i<18; i++) {
    const run = await timeline.begin("candy",[{id:"extra",model:fixtures[3]}],{},new Map());
    run.capture({type:"result",result:{id:"extra",text:"21"}});
    await run.finish(false);
  }
  await page.goto("http://localhost:3456/?theme=light");
  await $("body.ready").waitFor();
  await $("label[for=modeCandy]").click();
  await runs.nth(15).waitFor();
  await switchBoard("历史总榜");
  await leaderboard.getByText("18 次",{exact:true}).waitFor();
  await leaderboard.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await screenshot("ranking-history-narrow");
  assert.equal(await runs.count(),16);
  await runs.first().locator(".tl-summary").click();
  await runs.first().locator(".tl-answer").waitFor();
  await $(".tl-more").evaluate(el=>el.scrollIntoView({behavior:"instant"}));
  await runs.nth(previousCount+17).waitFor();
  assert.equal(await runs.count(),previousCount+18);
  assert.ok(await $(".tl-more").isHidden());
  assert.equal(await runs.first().evaluate(el=>el.open),true);
  const oldId = "1712345000000-" + crypto.randomUUID() + "-pelican";
  await writeFile(join(dir,"timeline",oldId+".json"),JSON.stringify({
    id:oldId,kind:"pelican",at:1712345000000,compact:true,
    targets:[{model:fixtures[0],state:"unscored",answer:"<svg xmlns=\"http://www.…"}],
  }));
  await $("label[for=modePelican]").click();
  const legacy = $('.tl-run[data-id="'+oldId+'"]');
  await legacy.locator(".tl-summary").click();
  await legacy.getByText(/旧记录未保存完整 SVG/).waitFor();
  assert.doesNotMatch(await legacy.innerText(),/<svg|需核对/);
  assert.equal(await legacy.locator(".tl-outcome").count(),0);
  await checkTimelineLayout();
  assert.equal(await legacy.locator("button.tl-art").count(),0);

  // Restore one priced, wrong answer. It needs a verdict but no duplicated
  // aggregate counters. The two timings use the same precision.
  await page.goto("about:blank");
  const savedState = JSON.parse(await readFile(stateFile,"utf8"));
  const savedTarget = JSON.parse(savedState["apicheck.compareConfigs.v1"]).find(c=>c.model===fixtures[0]&&!c.id.startsWith("acct-"));
  savedState["apicheck.compareConfigs.v1"] = JSON.stringify(JSON.parse(savedState["apicheck.compareConfigs.v1"])
    .map(config=>({...config,wire:"anthropic"})));
  savedState["apicheck.selectedConfigs.v1"] = JSON.stringify([savedTarget.id]);
  savedState["apicheck.benchmark.v1"] = JSON.stringify(BENCHMARK.id);
  savedState["apicheck.compareResults.v1"] = JSON.stringify({
    version:1,savedAt:Date.now(),prompt:BENCHMARK.prompt,
    results:[{id:savedTarget.id,model:savedTarget.model,name:savedTarget.name,text:"29",
      totalMs:9640,firstTokenMs:9140,cost:{usd:0.0123,complete:true},
      usage:{inputTokens:4066,cachedInputTokens:4062,outputTokens:45,totalTokens:4111}}],
  });
  await writeFile(stateFile,JSON.stringify(savedState));
  await page.setViewportSize({width:847,height:542});
  await page.goto("http://localhost:3456/?theme=light");
  await $('.result-outcome .verdict[data-state="incorrect"]').waitFor();
  assert.ok(await $("#resultOverview").isHidden());
  assert.equal(await $(".result-outcome .answer-value").innerText(),"29");
  assert.deepEqual(await $(".result-metrics dd").allTextContents(),["9.64 s","9.14 s","90 token/秒","4,111","99.9%"]);
  assert.equal(await $(".result-foot .row-cost").innerText(),"$0.0123");
  await screenshot("result-wrong");
  await $("#testRows .row-actions button").first().click();
  assert.deepEqual(await detail.locator(".detail-metrics dd").allTextContents(),["9.64 s","9.14 s","90 token/秒","4,111"]);
  assert.match(await detail.locator(".detail-cost").textContent(),/\$0.0123/);
  await screenshot("detail-priced");
  await page.keyboard.press("Escape");
  // Cached and reasoning tokens are subsets. The detail view should neither
  // count them twice nor invent a price when only usage was returned.
  await page.goto("about:blank");
  const sample = JSON.parse(savedState["apicheck.compareResults.v1"]);
  Object.assign(sample.results[0],{text:"21个（圆形9个，五角星形12个）。", totalMs:6480,firstTokenMs:5840,
    usage:{inputTokens:4596,outputTokens:86,totalTokens:4682,cachedInputTokens:4480,reasoningTokens:65}});
  delete sample.results[0].cost;
  await writeFile(stateFile,JSON.stringify({...savedState,"apicheck.compareResults.v1":JSON.stringify(sample)}));
  for (const [theme,width] of [["light",847],["dark",360]]) {
    await page.setViewportSize({width,height:542});
    await page.goto("http://localhost:3456/?theme="+theme);
    await $("#testRows .row-actions button").first().click();
    assert.deepEqual(await detail.locator(".detail-metrics dd").allTextContents(),["6.48 s","5.84 s","33 token/秒","4,682"]);
    assert.deepEqual(await detail.locator(".detail-usage > span").allTextContents(),["输入 4,596（含缓存 4,480）","输出 86（含推理 65）"]);
    assert.ok(await detail.locator(".detail-cost").isHidden());
    assert.ok(await detail.evaluate(el=>[...el.querySelectorAll(".modal-heading, .modal-content, .detail-metrics, .modal-footer")]
      .every(item=>item.scrollWidth<=item.clientWidth+1)));
    await screenshot("answer-"+theme);
    await page.keyboard.press("Escape");
  }
  // Two routes for the same model must retain independent disclosures.
  await page.goto("about:blank");
  const pair = Object.values(history)[0];
  const other = {...pair,id:savedTarget.id,decision:"scored",used:3,completeRanking:true,
    candidates:[{name:"demo A",probability:0.81},{name:"demo B",probability:0.19}]};
  savedState["apicheck.fingerprints.v1"]=JSON.stringify({[pair.id]:pair,[other.id]:other});
  await writeFile(stateFile,JSON.stringify(savedState));
  await page.setViewportSize({width:847,height:1100});
  await page.goto("http://localhost:3456/?theme=light");
  await $("body.ready").waitFor();
  await $("label[for=modeFingerprint]").click();
  await paused.check();
  await $(".fp-match").nth(1).waitFor();
  await checkDisclosureMotion($(".fp-disclosure").first());
  for(const header of await $(".fp-match").all()) await header.click();
  await waitForDisclosures();
  await $(".fp-card .fp-details .fp-ranking").nth(1).waitFor();
  assert.equal(await $(".fp-disclosure[open] > .fp-details:visible").count(),2);
  assert.equal(new Set(await $(".fp-details").evaluateAll(panels=>panels.map(p=>p.getAttribute("aria-label")))).size,2);
  for (const group of await $(".fp-disclosure").all()) {
    assert.ok(await group.evaluate(el=>{
      const frame = el.getBoundingClientRect(), head = el.querySelector(".fp-match").getBoundingClientRect();
      const panel = el.querySelector(".fp-details").getBoundingClientRect();
      return getComputedStyle(el).borderTopColor !== "rgba(0, 0, 0, 0)" &&
        Math.abs(panel.top-head.bottom)<1 && panel.left>frame.left && panel.right<frame.right &&
        Math.abs(frame.bottom-panel.bottom-1)<1 && getComputedStyle(el.closest(".fp-card").firstElementChild).position==="sticky";
    }));
  }
  await screenshot("two-expanded");
  await $(".fp-match").first().click();
  await waitForDisclosures();
  assert.equal(await $(".fp-card .fp-details:visible").count(),1);
  assert.equal(await $(".fp-card").nth(1).locator(".fp-ranking li:visible").count(),5);
  // Test changes on one account only after the fixture's result checks.
  const editPaused = $(".account-choice:has(.paused) .model-edit").first();
  await editPaused.click();
  if (!await $("#advancedParameters").evaluate(el=>el.open)) await $("#advancedParameters summary").click();
  await waitForDisclosures();
  assert.equal(await $("#modelTemperature").getAttribute("max"),"2");
  await $("#modelTemperature").fill("2.5");
  await $("#advancedParameters summary").click();
  await waitForDisclosures();
  await $("#saveModel").click();
  assert.ok(await $("#modelDialog").isVisible());
  assert.ok(await $("#modelTemperature").isVisible());
  await $("#modelTemperature").fill("0");
  await $("#pricingParameters summary").click();
  await waitForDisclosures();
  await $("#inputPrice").fill("0");
  await $("#outputPrice").fill("2.5");
  await $("#modelName").fill("模型别名");
  await screenshot("settings-prices");
  await $("#modelName").press("Enter");
  await $("#modelDialog").waitFor({state:"hidden"});
  assert.equal(await $(".account-choice:has(.paused) .model-choice-name").first().innerText(),"模型别名");
  await editPaused.click();
  assert.equal(await $("#modelName").inputValue(),"模型别名");
  assert.equal(await $("#settingsModelId").textContent(),"alpha/gpt-demo");
  assert.equal(await $("#modelTemperature").inputValue(),"0");
  assert.equal(await $("#inputPrice").inputValue(),"0");
  assert.equal(await $("#cachedInputPrice").inputValue(),"");
  assert.equal(await $("#outputPrice").inputValue(),"2.5");
  await $("#modelName").fill("不保存");
  await page.keyboard.press("Escape");
  await editPaused.click();
  assert.equal(await $("#modelName").inputValue(),"模型别名");
  await page.keyboard.press("Escape");
  // One model has both automatic routing and multiple explicit accounts.
  const checkedIds = () => $(".model-choice:has(input:checked)").evaluateAll(rows=>rows.map(row=>row.dataset.configId));
  await $('.account-choice[data-provider="alpha"]:not(:has(.paused)) input').check();
  await $(".model-search").fill("extra-demo");
  await $(".account-choice[data-pin-only] input").check();
  await $(".model-search").fill("");
  const previousIds = await checkedIds();
  assert.equal(previousIds.length,4);
  assert.equal(previousIds.filter(id=>id.startsWith("acct-")).length,3);
  await $("label[for=modeIntelligence]").click();
  assert.deepEqual(await checkedIds(),previousIds);
  assert.match(await $(".iq-setup").innerText(),/24 次请求/);
  const beforeReload = benchmarkCalls.length + fingerprints.length;
  async function reloadChoices() {
    await page.reload();
    await $("body.ready").waitFor();
    assert.equal(benchmarkCalls.length + fingerprints.length,beforeReload);
  }
  await reloadChoices();
  assert.deepEqual(await checkedIds(),previousIds);
  assert.ok(await $(".account-choice[data-pin-only] input").isVisible());
  await $("label[for=modeIntelligence]").click();
  assert.deepEqual(await checkedIds(),previousIds);
  pausedPin = "replacement";
  await reloadChoices();
  const surviving = await checkedIds();
  assert.equal(surviving.length,2);
  assert.ok(surviving.every(id=>previousIds.includes(id)));
  assert.ok(!await paused.isChecked());
  await $("label[for=modeIntelligence]").click();
  assert.deepEqual(await checkedIds(),surviving);
  assert.match(await $(".iq-setup").innerText(),/12 次请求/);
  await $("label[for=modeCandy]").click();
  pausedPin = "paused";
  await $("#refresh").click();
  await $(".account-choice[data-pin-only] input:checked").waitFor();
  assert.deepEqual(await checkedIds(),previousIds);
  const cleared = page.waitForResponse(r=>r.url().endsWith("/api/state") && r.request().method()==="POST" &&
    JSON.parse(r.request().postData())["apicheck.selectedConfigs.v1"]==="[]");
  for (const id of previousIds) await $('#modelsList [data-config-id="'+id+'"] input').uncheck();
  await cleared;
  await reloadChoices();
  assert.deepEqual(await checkedIds(),[]);
  assert.doesNotMatch(await readFile(stateFile,"utf8"),/via-host|apiKey|实验账号|研究组|example\.org|"pin":/);
  fixtures.push("auto/claude-opus-5-5");
  await $("#refresh").click();
  await $('.model-choice[data-provider="auto"] .model-edit').click();
  assert.equal(await $("#settingsRoute").innerText(),"自动路由");
  assert.equal(await $("#modelDialog .provider-icon use").getAttribute("href"),"#git-compare-arrows");
  assert.ok(await $("#modelDialog .result-paused").isHidden());
  await page.setViewportSize({width:847,height:542});
  await screenshot("settings-routing");
  const copiedId = await $(".settings-id button").evaluate(async button=>{
    let value;
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{value=text;}}});
    try { button.click(); return value; } finally { delete navigator.clipboard; }
  });
  assert.equal(copiedId,"auto/claude-opus-5-5");
  await page.keyboard.press("Escape");
  assert.deepEqual(errors,[]);
  // No further user input should be needed to save after a network failure.
  const writeSelection = () => page.waitForResponse(r=>r.url().endsWith("/api/state") && r.request().method()==="POST" && r.ok());
  const picks = async () => JSON.parse(JSON.parse(await readFile(stateFile,"utf8"))["apicheck.selectedConfigs.v1"]);
  const firstSaved = writeSelection();
  await $("body").evaluate(()=>{window.failedSaves=2;});
  await paused.check();
  await $("#saveStatus").waitFor();
  assert.doesNotMatch(await $("#saveStatus").innerText(),/Load failed/);
  assert.ok(await $("#saveStatus").evaluate(el=>{
    const toast = document.querySelector("#notification:popover-open");
    return !toast || toast.getBoundingClientRect().bottom < el.getBoundingClientRect().top;
  }));
  await screenshot("save-retry");
  await firstSaved;
  await $("#saveStatus").waitFor({state:"hidden"});
  assert.deepEqual(await picks(),await checkedIds());
  const nextSaved = writeSelection();
  await $("body").evaluate(()=>{window.failedSaves=2;});
  await paused.uncheck();
  await $("#saveStatus").waitFor();
  await paused.check();
  await $("#saveStatus button").click();
  await nextSaved;
  await $("#saveStatus").waitFor({state:"hidden"});
  assert.deepEqual(await picks(),await checkedIds());
  // Rotate the real service ticket without reloading the sandboxed frame.
  const resumed = page.waitForResponse(r=>r.url().endsWith("/api/resume") && r.ok());
  const savedAgain = writeSelection();
  const beforeResume = benchmarkCalls.length;
  service = startService();
  await $('.model-choice[data-provider="auto"] input').check();
  await resumed;
  await savedAgain;
  assert.deepEqual(await picks(),await checkedIds());
  assert.equal(benchmarkCalls.length,beforeResume);
  assert.ok(await $("#notice").isHidden());
  assert.ok(await $("#saveStatus").isHidden());
  await $('.model-choice[data-provider="auto"] input').uncheck();
  await $("label[for=modeCandy]").click();
  await $("#startTest").click();
  await $('#startTest[data-stopping="false"]').waitFor();
  assert.equal(benchmarkCalls.length,beforeResume+1);
  await $("body").evaluate(()=>{window.lostResponse=true;});
  await $("#startTest").click();
  await $('#startTest[data-stopping="false"]').waitFor();
  assert.equal(benchmarkCalls.length,beforeResume+2,"an ambiguous test failure must not issue another request");
  // Give the scrollport room on either side of the retry target. Retrying
  // must keep that node mounted, then respect later wheel input.
  await $(".model-search").fill("自动分配");
  await sameModel.check();
  await single.locator("input").check();
  await $(".model-search").fill("");
  const workspaceScroll = $(".workspace-scroll");
  const measureTop = locator => locator.evaluate(el=>el.getBoundingClientRect().top);
  async function checkRetry(button, anchor) {
    await $(".timeline").evaluate(el=>{el.style.minHeight="900px";});
    await button.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    const y = await measureTop(button);
    const existing = await button.elementHandle();
    waitForBenchmark = Promise.withResolvers();
    await button.click();
    await $('#startTest[data-stopping="true"]').waitFor();
    assert.ok(await existing.evaluate(el=>el.isConnected),"retry keeps the same control mounted");
    assert.ok(Math.abs(await measureTop(button)-y)<=1,"start preserves retry position");
    const bounds = await workspaceScroll.boundingBox();
    await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height-35);
    const scrollTop = await workspaceScroll.evaluate(el=>el.scrollTop);
    await page.mouse.wheel(0,-19);
    await workspaceScroll.evaluate(async el=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const recentScroll = await workspaceScroll.evaluate(el=>el.scrollTop);
    assert.ok(recentScroll < scrollTop,"an upward wheel step remains in effect");
    const moved = await measureTop(anchor);
    waitForBenchmark.resolve();
    waitForBenchmark = null;
    await $('#startTest[data-stopping="false"]').waitFor();
    assert.ok(Math.abs(await measureTop(anchor)-moved)<=1,"completion preserves the latest position");
  }
  await checkProviderLogo($("#testRows .row-model:has(small:has-text('alpha'))").first());
  await checkRetry($("#testRows .row-actions button:last-child").last(),$("#testRows .test-row").first());
  await $("label[for=modePelican]").click();
  await checkProviderLogo($("#svgResults .svg-result-heading:has(.target-source:has-text('alpha'))").first());
  await checkRetry($("#svgResults .svg-result-retry").last(),$("#svgResults .svg-result-card").first());
  await $("label[for=modeIntelligence]").click();
  await iq.locator(".iq-repeat").click();
  await iq.getByText(/本轮完成/).waitFor();
  const originalPrompts = new Set(intelligenceCalls.slice(0,12).map(c=>c.prompt));
  assert.equal(intelligenceCalls.length,30);
  await leaderboard.locator(".rank-account").filter({hasText:"实验账号"}).waitFor();
  assert.equal(await leaderboard.locator(".rank-source").getByText("alpha",{exact:true}).count(),2);
  await iq.locator(".iq-entry").filter({hasText:"实验账号"}).hover();
  assert.match(await iq.locator(".iq-dimensions strong").innerText(),/实验账号/);
  assert.ok(intelligenceCalls.every(call=>originalPrompts.has(call.prompt)));
  await screenshot("intelligence-replay");
  await iq.locator(".iq-levels label").nth(1).click();
  await $("#intelligenceStart").click();
  await iq.locator(".iq-question").nth(17).waitFor({state:"attached"});
  assert.equal(await iq.locator(".iq-entry:enabled").count(),3);
  assert.equal(await iq.locator(".iq-series").count(),2,"identical profiles share one outline");
  assert.equal(intelligenceCalls.length,84);
  assert.equal(new Set(intelligenceCalls.slice(30).map(c=>c.prompt)).size,18);
  await page.setViewportSize({width:1010,height:760});
  await iq.locator(".iq-entry").last().hover();
  await screenshot("intelligence-standard");
  await iq.getByRole("button",{name:"导出",exact:true}).click();
  await $("#notification").getByText(/下载文件夹/).waitFor();
  const reportFile = (await readdir(dir)).find(name=>name.startsWith("玉衡-intelligence-"));
  const exported = JSON.parse(await readFile(join(dir,reportFile),"utf8"));
  assert.equal(exported.questions.length,18);
  assert.equal(exported.targets.length,3);
  assert.doesNotMatch(JSON.stringify(exported),/apiKey|via-host|baseUrl|@example.org|"pin":/);
  assert.equal(await workspaceScroll.evaluate(el=>getComputedStyle(el).overscrollBehaviorY),"none");
  // Both routes request the same model. The top library candidate differs.
  await page.goto("about:blank");
  const colored = (target,match)=>({...target,model:"alpha/gpt-demo",decision:"scored",used:3,completeRanking:true,
    candidates:[{name:match ? "gpt-demo" : "demo-alt",probability:0.992},{name:match ? "demo-alt" : "gpt-demo",probability:0.008}]});
  savedState["apicheck.fingerprints.v1"]=JSON.stringify({[pair.id]:colored(pair,true),[other.id]:colored(other,false)});
  savedState["apicheck.selectedConfigs.v1"]=JSON.stringify([pair.id,other.id]);
  await writeFile(stateFile,JSON.stringify(savedState));
  for (const [theme,colors] of [["light",["rgb(227, 246, 235)","rgb(255, 240, 223)"]],["dark",["rgb(32, 62, 52)","rgb(71, 47, 32)"]]]) {
    await page.setViewportSize({width:847,height:730});
    await page.goto("http://localhost:3456/?theme="+theme);
    await $("body.ready").waitFor();
    await $("label[for=modeFingerprint]").click();
    for (const [i,tone] of ["match","mismatch"].entries()) {
      const fold = $('.fp-disclosure[data-tone="'+tone+'"]');
      await fold.waitFor();
      assert.equal(await fold.evaluate(el=>getComputedStyle(el).backgroundColor),colors[i]);
      assert.doesNotMatch(await fold.locator("summary").innerText(),/一致|匹配|偏离/);
    }
    await screenshot("fingerprint-tones-"+theme);
  }
  // The same model can come from OpenAI or another provider with its own mark.
  fixtures.push("openai/gpt-demo");
  await writeFile(markPaths.stateFile,JSON.stringify({providers:{providers:[
    {id:"alpha",icon:"codex-color"}, {id:"openai",icon:"openai"},
  ]}}));
  for (const theme of ["light","dark"]) {
    await page.goto("http://localhost:3456/?theme="+theme);
    await $("body.ready").waitFor();
    await $("label[for=modePelican]").click();
    await $(".model-search").fill("openai");
    const choice = $('.model-choice[data-provider="openai"]');
    await choice.locator("input").check();
    const heading = $('#svgResults .svg-result-heading:has(.target-source:has-text("openai"))');
    for (const container of [choice,heading]) {
      const logo = container.locator("svg.provider-logo");
      assert.equal(await logo.locator("use").getAttribute("href"),"#openai");
      assert.ok(await logo.evaluate(svg=>svg.getBBox().width > 10 && getComputedStyle(svg).stroke === "none"));
    }
    await checkProviderLogo($("#svgResults .svg-result-heading:has(.target-source:has-text('alpha'))").first());
    await heading.scrollIntoViewIfNeeded();
    await screenshot("openai-"+theme);
  }
  const pinnedRows = $('.account-choice[data-provider="alpha"][data-model="gpt-demo"]');
  const pinnedIds = await pinnedRows.evaluateAll(rows=>rows.map(row=>row.dataset.configId));
  assert.equal(pinnedIds.length,2);
  const drawings = await timeline.begin("pelican",pinnedIds.map(id=>({id,model:fixtures[0]})),{},new Map());
  for (const id of pinnedIds) drawings.capture({type:"result",result:{id,text:"<svg></svg>"}});
  await drawings.finish(false);
  await timeline.rateDrawing({id:drawings.id,index:1,stars:5});
  for (const [theme,width] of [["light",880],["dark",360]]) {
    await page.setViewportSize({width,height:640});
    await page.goto("http://localhost:3456/?theme="+theme);
    await $("body.ready").waitFor();
    await $("label[for=modePelican]").click();
    await leaderboard.locator(".rank-account").nth(1).waitFor();
    await checkRankingColumns();
    assert.deepEqual(await leaderboard.locator(".rank-account").allTextContents(),["实验账号","a•••st@example.org"]);
    assert.deepEqual(await leaderboard.locator(".rank-value").allTextContents(),["5.0","待评分"]);
    await leaderboard.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await screenshot("ranking-accounts-"+theme);
    await switchBoard("历史总榜");
    await checkRankingColumns();
    assert.equal(await leaderboard.locator(".rank-account").filter({hasText:"实验账号"}).count(),1);
    assert.ok(await leaderboard.locator(".rank-account").filter({hasText:"自动分配"}).count()>0);
  }
  const iqRoutes = ["alpha","beta","gamma","delta","epsilon","openai"].map(id=>({id,model:id+"/gpt-demo"}));
  for (const route of iqRoutes) if (!fixtures.includes(route.model)) fixtures.push(route.model);
  const questions = createPaper(6);
  const sharedRun = await timeline.begin("intelligence",iqRoutes,{questions},new Map());
  for (const [i,route] of iqRoutes.entries()) {
    for (const [index,q] of questions.entries()) {
      const correct = i !== 0 || index !== 0;
      sharedRun.capture({type:"answer",id:route.id,index,response:{correct,text:correct?q.answer:"错答",ms:2460+i*250,tokens:i===2?4499:122}});
    }
  }
  await sharedRun.finish(false);
  for (const [theme,width] of [["light",880],["dark",880],["light",360]]) {
    await page.setViewportSize({width,height:600});
    await page.goto("http://localhost:3456/?theme="+theme);
    await $("body.ready").waitFor();
    await $("label[for=modeIntelligence]").click();
    await iq.locator(".iq-entry").nth(5).waitFor();
    assert.match(await iq.locator(".iq-model").innerText(),/^gpt-demo/);
    assert.equal(await iq.locator(".iq-entry:enabled").count(),6);
    assert.equal(await iq.locator(".iq-series").count(),2);
    assert.equal(await iq.locator(".iq-axis-row").first().locator("span").last().textContent(),"83%");
    assert.equal(await iq.locator(".iq-tokens").nth(2).textContent(),"26,994");
    assert.ok(await iq.locator(".iq-legend").evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    await iq.locator(".iq-entry").first().click();
    assert.equal(await iq.locator(".iq-series").count(),1);
    assert.equal(await iq.locator('.iq-entry[aria-pressed=true]').count(),5);
    await iq.locator(".iq-reset").click();
    assert.equal(await iq.locator(".iq-series").count(),2);
    assert.equal(await iq.locator('.iq-entry[aria-pressed=true]').count(),6);
    await page.mouse.move(1,1);
    await iq.locator(".iq-comparison").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await screenshot("intelligence-six-"+width+"-"+theme);
  }
  await $("body").evaluate((body,questions)=>{window.quizProgress=questions;},createPaper(36));
  await iq.locator(".iq-levels label").last().click();
  await $("#intelligenceStart").click();
  const progressRow = iq.locator(".iq-entry").first();
  await progressRow.getByText("32/36",{exact:true}).waitFor();
  assert.ok(await progressRow.locator(".iq-progress-fill").evaluate(fill=>{
    const bounds = fill.getBoundingClientRect();
    const width = fill.parentElement.getBoundingClientRect().width;
    const style = getComputedStyle(fill);
    return Math.abs(bounds.width - width * 32/36) < 1 && style.overflow === "hidden"
      && parseFloat(style.borderTopRightRadius) >= bounds.height/2
      && parseFloat(style.borderBottomRightRadius) >= bounds.height/2
      && Math.abs(fill.firstElementChild.getBoundingClientRect().width - width * 26/36) < 1;
  }));
  assert.equal(await progressRow.locator(".iq-correct").textContent(),"26");
  assert.equal(await progressRow.locator(".iq-wrong").textContent(),"6");
  assert.equal(await progressRow.locator(".iq-pending").textContent(),"待答 4");
  assert.equal(await progressRow.locator(".iq-grade").textContent(),"进行中");
  assert.equal(await iq.locator(".iq-grade").nth(1).textContent(),"100 分");
  assert.equal(await iq.locator(".iq-wrong").nth(2).textContent(),"0");
  assert.equal(await iq.locator(".iq-failure").nth(2).textContent(),"1 题请求失败");
  for (const width of [360,740,880,1040]) {
    await page.setViewportSize({width,height:640});
    await progressRow.evaluate(row=>row.scrollIntoView({block:"center",behavior:"instant"}));
    await screenshot("iq-progress-"+width);
  }
  await page.keyboard.press("Escape");
  await progressRow.getByText("未答 4",{exact:true}).waitFor();
  assert.equal(await progressRow.locator(".iq-grade").textContent(),"未完成");
  failureMessage = "模型未在该账号下启用。请核对模型权限。 " + "检查网关路由。".repeat(25);
  const errorDetails = $("#testErrorDetails:popover-open");
  await $("label[for=modeFingerprint]").click();
  await $("#fingerprintStart:enabled").click();
  const sampleError = $(".fp-error").first();
  await sampleError.hover();
  await errorDetails.waitFor();
  assert.equal(await errorDetails.locator(".error-popover-message").textContent(),"网关返回 HTTP 404\n\n" + failureMessage);
  assert.ok(await errorDetails.evaluate(el=>{
    const rect = el.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  }));
  await screenshot("fingerprint-error-details");
  await page.keyboard.press("Escape");
  await errorDetails.waitFor({state:"hidden"});
  await $("label[for=modeCandy]").click();
  await $("#startTest:enabled").click();
  const resultError = $(".row-verdict .error-trigger").first();
  await resultError.press("Enter");
  await errorDetails.waitFor();
  assert.match(await errorDetails.textContent(),/HTTP 404: 模型未在该账号下启用/);
  await page.keyboard.press("Escape");
  await errorDetails.waitFor({state:"hidden"});
  await $("label[for=modePelican]").click();
  const cardSize = frame.getByRole("slider",{name:"卡片大小"});
  const thumbnail = $(".svg-result-preview").first();
  await cardSize.waitFor();
  const compact = await thumbnail.boundingBox();
  assert.ok(compact.height < 138);
  const savedSize = page.waitForResponse(response=>response.url().endsWith("/api/state") && response.ok() &&
    response.request().method() === "POST" && response.request().postDataJSON()["apicheck.drawingSize.v1"] === "328");
  await cardSize.press("End");
  await savedSize;
  const large = await thumbnail.boundingBox();
  assert.ok(large.height > compact.height && large.width > compact.width);
  await page.setViewportSize({width:360,height:640});
  await page.goto("http://localhost:3456/?theme=dark");
  await $("body.ready").waitFor();
  await $("label[for=modePelican]").click();
  assert.equal(await cardSize.inputValue(),"328");
  assert.ok(await thumbnail.evaluate(el=>el.getBoundingClientRect().right <= innerWidth));
  await cardSize.scrollIntoViewIfNeeded();
  await screenshot("drawing-cards-narrow");
  // Two accounts for the same model can run on multiple tabs at once.
  failureMessage = null;
  await page.goto("about:blank");
  delete savedState["apicheck.prompts.v1"];
  savedState["apicheck.selectedConfigs.v1"] = JSON.stringify(pinnedIds);
  await writeFile(stateFile,JSON.stringify(savedState));
  await page.goto("http://localhost:3456/?theme=light");
  await $("body.ready").waitFor();
  await $("label[for=modeFingerprint]").click();
  await $("body").evaluate(()=>{window.holdSample=true;});
  const retries = $(".fp-retry");
  const sampleCount = fingerprints.length;
  await retries.first().click();
  await live.waitFor();
  await $("body").evaluate(()=>{window.finishFirst = window.releaseSample;});
  await retries.last().click();
  await activeSamples.nth(5).waitFor();
  assert.equal(fingerprints.length,sampleCount+6);
  await $("body").evaluate(()=>window.failSample());
  await $(".fp-status").getByText(/1 个中断/).waitFor();
  assert.ok(await retries.first().isDisabled());
  assert.ok(await retries.last().isEnabled());
  assert.equal(await activeSamples.count(),3);
  await retries.last().click();
  await activeSamples.nth(5).waitFor();
  await $("body").evaluate(()=>window.releaseSample());
  await $(".fp-status").getByText("正在检测 · 已完成 1 / 2 个目标").waitFor();
  assert.equal(await activeSamples.count(),3);
  assert.ok(await retries.last().isEnabled());
  assert.ok(await retries.first().isDisabled());

  await $("label[for=modePelican]").click();
  await $("body").evaluate((_,id)=>{
    window.holdDrawing=id;
    window.autoStartDrawing=true;
  },SVG_BENCHMARK.id);
  const drawingRequest = page.waitForRequest(r=>r.url().endsWith("/api/compare"));
  await $("#startTest").click();
  assert.deepEqual((await drawingRequest).postDataJSON().configs.map(c=>c.id),pinnedIds);
  await $("#svgResults").getByText(/已接收 42 字符/).waitFor();
  await paused.uncheck();
  assert.equal(await $(".picked-count").textContent(),"1");
  assert.equal(await $("#svgResults .svg-result-card").count(),2);
  await $("#refresh").click();
  await $("#refresh:not([aria-busy])").waitFor();
  await $("#svgResults").getByText(/已接收 42 字符/).waitFor();
  await $("label[for=modeCandy]").click();
  assert.equal(await $("#testRows .test-row").count(),1);
  assert.equal(await $(".mode-option.is-running").count(),2);
  await $("#batchSettings").click();
  await $("#batchTemperatureEnabled").check();
  await $("#batchTemperature").fill("0.7");
  await $("#batchDialog .primary-button").click();
  await $("#batchDialog").waitFor({state:"hidden"});
  const candyRequest = page.waitForRequest(r=>r.url().endsWith("/api/compare"));
  await $("#startTest").click();
  assert.deepEqual((await candyRequest).postDataJSON().configs.map(c=>[c.id,c.temperature]),[[pinnedIds[0],0.7]]);
  await $('#startTest[data-stopping="false"]').waitFor();
  assert.equal(await $(".answer-value").textContent(),"21");
  await $("label[for=modePelican]").click();
  await $("#svgResults").getByText(/已接收 42 字符/).waitFor();
  await $("label[for=modeCandy]").click();
  await $("body").evaluate(()=>window.finishFirst());
  await $("label[for=modeFingerprint].is-running").waitFor({state:"detached"});
  assert.ok(await $("label[for=modePelican].is-running").isVisible());
  await paused.check();
  waitForBenchmark = Promise.withResolvers();
  const rowRetry = $("#testRows .row-actions button:last-child");
  await rowRetry.first().click();
  assert.ok(await rowRetry.first().isDisabled());
  assert.ok(await rowRetry.last().isEnabled());
  await rowRetry.last().click();
  assert.equal(await $("#testRows .verdict[data-state=running]").count(),2);
  await page.keyboard.press("Escape");
  waitForBenchmark.resolve();
  waitForBenchmark = null;
  assert.equal(await $("#startTest").getAttribute("data-stopping"),"false");
  assert.ok(await $("label[for=modePelican].is-running").isVisible());
  await $("#startTest").click();
  await $('#startTest[data-stopping="false"]').waitFor();
  const savedHistory = page.waitForResponse(response=>{
    if (!response.url().endsWith("/api/state") || response.request().method()!=="POST" || !response.ok()) return false;
    const state = response.request().postDataJSON();
    const {models} = JSON.parse(state["apicheck.answerHistory.v1"]);
    return pinnedIds.every(id=>models[id]?.at(-1)?.benchmark === SVG_BENCHMARK.id);
  });
  await $("body").evaluate(()=>window.finishDrawing());
  await $(".mode-option.is-running").waitFor({state:"detached"});
  const afterDrawing = (await savedHistory).request().postDataJSON();
  assert.equal(JSON.parse(afterDrawing["apicheck.benchmark.v1"]),BENCHMARK.id);
  assert.deepEqual(JSON.parse(afterDrawing["apicheck.compareResults.v1"]).results.map(r=>r.text),["21","21"]);
  assert.deepEqual(await $(".answer-value").allTextContents(),["21","21"]);
  await $("label[for=modePelican]").click();
  await $("#svgResults .drawing-rating").nth(1).waitFor();
  assert.equal(await $("#svgResults .svg-result-preview img").count(),2);
  await $("label[for=modeFingerprint]").click();
  assert.equal(await $(".fp-card .fp-match").count(),2);
  assert.equal(await $(".fp-retry:enabled").count(),2);
  assert.equal(await activeSamples.count(),0);
  assert.equal(fingerprints.length,sampleCount+9);
  assert.ok(errors.length<=1 && errors.every(text=>text.includes("403")),JSON.stringify(errors));
  console.log("UI smoke passed");
} catch(e) {
  console.error(errors);
  await page.screenshot({path:join(dir,"error.png")});
  throw e;
} finally { await browser.close(); }
