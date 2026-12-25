import { readComparisonStream } from "../public/ndjson.js";
import { formatFirstTokenDelay } from "../public/duration.js";
import { dimensions, levels, intelligenceScore } from "./intelligence.js";
import { targetInfo, providerMark } from "./result-view.js";

function radar(svgNode) {
  const chart = svgNode("svg", {viewBox:"0 0 320 246",class:"iq-radar",role:"img"});
  const point = (i,r) => {
    const angle = i * 2 * Math.PI / dimensions.length;
    return [160 + r*Math.sin(angle), 123 - r*Math.cos(angle)];
  };
  const radius = 85;
  const polygon = values => values.map((value,i)=>point(i,radius*value).join(",")).join(" ");
  for (let ring = 4; ring > 0; ring--) {
    chart.append(svgNode("polygon",{class:"iq-ring",points:polygon(dimensions.map(()=>ring/4))}));
  }
  const labels = dimensions.map((name,i)=>{
    const [x,y] = point(i,radius);
    chart.append(svgNode("line",{x1:160,y1:123,x2:x,y2:y,class:"iq-axis"}));
    const label = svgNode("text",{x:i===0 || i===3 ? 160 : x<160 ? 76 : 244,
      y:i===0 ? 16 : i===3 ? 238 : y+4,"text-anchor":x<159 ? "end" : x>161 ? "start" : "middle"});
    label.textContent = name;
    chart.append(label);
    return label;
  });
  const plots = svgNode("g");
  chart.append(plots);
  function draw(rows,focus) {
    plots.replaceChildren();
    const descriptions = [];
    labels.forEach((label,i)=>{
      label.textContent = dimensions[i];
      if (!focus) return;
      const axis = focus.score.axes[i];
      const value = svgNode("tspan",{x:label.getAttribute("x"),dy:i === 3 ? -14 : 15,fill:focus.color});
      value.textContent = axis.correct + "/" + axis.total;
      label.append(value);
    });
    for (const {name,color,score} of rows) {
      const values = score.axes.map(axis=>axis.correct / axis.total);
      const group = svgNode("g",{class:"iq-series",color});
      if (focus && focus.color !== color) group.setAttribute("opacity","0.16");
      group.append(svgNode("polygon",{points:polygon(values)}));
      values.forEach((value,i)=>{
        const [cx,cy] = point(i,radius*value);
        const dot = svgNode("circle",{cx,cy,r:3});
        const hint = svgNode("title");
        hint.textContent = `${name} · ${dimensions[i]} ${score.axes[i].correct}/${score.axes[i].total}`;
        dot.append(hint);
        group.append(dot);
      });
      descriptions.push(name + " " + values.map((v,i)=>dimensions[i]+Math.round(v*100)+"%").join("，"));
      plots.append(group);
    }
    chart.setAttribute("aria-label", descriptions.length ? descriptions.join("。") : "六维正确率，等待完整答卷");
  }
  return {chart,draw};
}

function review(node,icon,questions,rows) {
  const section = node("section","iq-review");
  const head = node("div","iq-head");
  const filter = node("label");
  const missed = node("input");
  missed.type = "checkbox";
  filter.append(missed,"仅看错题与未完成");
  head.append(node("h2","","逐题对比"),filter);
  const empty = node("p","iq-muted","全部答对了");
  empty.hidden = true;
  section.append(head,empty);
  const items = questions.map(({prompt,axis,answer},i)=>{
    const fold = node("details","iq-question");
    const title = node("summary");
    const correct = rows.filter(row=>row.answers[i]?.correct).length;
    const count = node("span","",`${correct}/${rows.length} 答对`);
    fold.dataset.perfect = String(correct === rows.length);
    title.append(node("span","",String(i+1).padStart(2,"0")),node("strong","",dimensions[axis]),
      node("span","iq-excerpt",prompt),count,icon("chevron-down"));
    const body = node("div","iq-answer");
    body.append(node("p","",prompt),node("strong","iq-reference","标准答案　"+answer));
    for (const row of rows) {
      const result = row.answers[i];
      const line = node("div","iq-response");
      const meta = node("div");
      const label = node("strong","",row.name);
      label.style.setProperty("--series",row.color);
      const value = result?.error || (result ? result.text || "空答案" : "未作答");
      const state = !result || result.error ? "未完成" : result.correct ? "正确" : "错误";
      line.dataset.state = state;
      const timing = result ? formatFirstTokenDelay(result.ms) : "";
      meta.append(label,node("small","",timing),node("span","",state));
      line.append(meta,node("pre","",value + (result?.truncated ? "…（仅显示前 2048 字符）" : "")));
      body.append(line);
    }
    fold.append(title,body);
    section.append(fold);
    return fold;
  });
  missed.addEventListener("change",()=>{
    for (const item of items) item.hidden = missed.checked && item.dataset.perfect === "true";
    empty.hidden = items.some(item=>!item.hidden);
  });
  return section;
}

export function intelligenceView({ui,node,svgNode,icon,platform,configs,selectedIds,showToast,update}) {
  const start = node("button","primary-button");
  start.id = "intelligenceStart";
  start.setAttribute("aria-keyshortcuts","Control+Enter Meta+Enter");
  ui.startTest.after(start);
  const view = node("section","iq-view");
  view.id = "intelligenceView";
  ui.compareView.after(view);
  const setup = node("section","iq-panel iq-setup");
  const modes = node("fieldset","iq-levels");
  modes.append(node("legend","sr-only","试卷题量"));
  const estimate = node("p","iq-muted");
  const status = node("p","iq-status");
  status.setAttribute("role","status");
  const output = node("div","iq-output");
  const intro = node("p","iq-intro","每轮随机出题，所有模型独立回答同一套题。本机按正确率评分，每题等权。");
  setup.append(modes,estimate);
  view.append(setup,status,output);
  const chosen = () => configs().filter(c=>selectedIds().has(c.id));
  let size = 6, controller, test;
  for (const [value,title] of levels) {
    const label = node("label");
    const radio = node("input");
    Object.assign(radio,{type:"radio",name:"intelligence-size",value:String(value),checked:value===size});
    radio.addEventListener("change",()=>{size = value; render();});
    label.append(radio, node("span","",`${title} · ${value} 题`));
    modes.append(label);
  }

  function render() {
    if (!ui.modeIntelligence.checked) return;
    const targets = chosen();
    const running = Boolean(controller);
    start.disabled = !running && !targets.length;
    start.dataset.stopping = String(running);
    start.replaceChildren(icon(running ? "square" : "play"),node("span","",running ? "停止测试" : "开始测试"));
    modes.disabled = running;
    const paused = targets.filter(c=>platform.accounts.get(c.id)?.enabled === false).length;
    estimate.textContent = targets.length ? `${running ? "下次 " : ""}${targets.length} 个目标 · 预计 ${targets.length * size} 次请求` + (paused ? ` · 含 ${paused} 个停用账号` : "") : "请从左侧勾选模型或账号";
    for (const button of document.querySelectorAll(".iq-repeat")) {
      button.disabled = running || !targets.length;
      button.title = "用原卷测试当前勾选的目标，预计 " + Number(button.dataset.size) * targets.length + " 次请求";
    }
    if (!test && !running) {
      const empty = node("section","iq-panel iq-intro-panel");
      const {chart,draw} = radar(svgNode);
      draw([]);
      const text = node("div");
      text.append(node("h2","","六维能力对比"),intro,node("p","iq-muted",`每个维度 ${size / dimensions.length} 题。完成后可对比雷达图，展开查看各模型的答案和错题。`));
      empty.append(chart,text);
      output.replaceChildren(empty);
    }
  }

  function comparison(run,active = false) {
    const panel = node("article","iq-panel iq-comparison");
    const head = node("div","iq-head");
    const questions = run.questions;
    const title = node("h2","",`${levels.get(questions.length)}测试 · ${questions.length} 题`);
    const tools = node("div","iq-tools");
    head.append(title,tools);
    const overview = node("div","iq-overview");
    const {chart,draw} = radar(svgNode);
    const legend = node("div","iq-legend");
    const note = node("p","iq-muted");
    overview.append(chart,legend);
    panel.append(head,overview,note);
    const rows = run.targets.map((item,i)=>{
      const id = item.account || item.id || "";
      const config = {id,model:item.model,name:item.name || item.model.split("/").at(-1)};
      const info = targetInfo(config,platform);
      const name = config.name + " · " + info.subtitle;
      const color = `var(--iq-${i})`;
      const entry = node("button","iq-entry");
      entry.style.setProperty("--series",color);
      entry.setAttribute("aria-pressed","true");
      const identity = node("span","iq-identity");
      identity.append(node("strong","",config.name),node("small","",info.subtitle));
      const grade = node("strong","iq-grade");
      const facts = node("small","iq-facts");
      entry.append(node("span","iq-swatch"),providerMark(info,platform,node,icon),identity,grade,facts);
      legend.append(entry);
      for (const event of ["pointerenter","pointerleave","focus","blur"]) entry.addEventListener(event,redraw);
      entry.addEventListener("click",()=>{
        entry.setAttribute("aria-pressed",String(entry.getAttribute("aria-pressed") !== "true"));
        redraw();
      });
      return {entry,name,color,grade,facts,answers:item.answers};
    });
    function redraw() {
      const ready = rows.filter(row=>row.score.score !== null);
      const shown = ready.filter(row=>row.entry.getAttribute("aria-pressed")==="true");
      const focus = shown.find(row=>row.entry.matches(":hover")) || shown.find(row=>row.entry.matches(":focus-visible"));
      draw(shown,focus);
      note.textContent = ready.length ? "悬停或聚焦模型查看各维度答对题数，点击可隐藏或显示曲线。" : "完成整份试卷后显示雷达图和百分制得分。";
    }
    function paint(running) {
      for (const row of rows) {
        const {entry,grade,facts,answers,name} = row;
        const score = row.score = intelligenceScore(questions,answers);
        const failures = answers.length - score.answered;
        const done = score.score !== null;
        entry.disabled = !done;
        grade.textContent = done ? Number(score.score.toFixed(1)) + " 分" : running && answers.length < questions.length ? `${answers.length}/${questions.length}` : "未完成";
        const fields = [`答对 ${score.correct}/${questions.length}`];
        if (failures) fields.push(`${failures} 题请求失败`);
        if (score.averageMs !== null) fields.push("每题 " + formatFirstTokenDelay(score.averageMs));
        if (score.tokens !== null) fields.push(score.tokens.toLocaleString()+" Tokens");
        facts.textContent = fields.join(" · ");
        const breakdown = score.axes.map((axis,i)=>dimensions[i]+" "+axis.correct+"/"+axis.total).join("，");
        entry.title = name + "\n" + breakdown;
        entry.setAttribute("aria-label",[name,grade.textContent,facts.textContent,breakdown].join("，"));
      }
      redraw();
    }
    function finish() {
      paint(false);
      if (run.id) {
        const replay = node("button","subtle-button iq-repeat");
        replay.append(icon("rotate-ccw"),"原卷复测");
        replay.dataset.size = questions.length;
        replay.title = "用原卷测试当前勾选的目标，预计 " + questions.length * chosen().length + " 次请求";
        replay.disabled = !chosen().length || Boolean(controller);
        replay.addEventListener("click",()=>void begin(run.id,questions.length));
        tools.append(replay);
      }
      const save = node("button","subtle-button");
      save.append(icon("arrow-down-to-line"),"导出");
      save.addEventListener("click",()=>void platform.exportFile("intelligence",{
        at:run.at,questions,targets:run.targets.map(({model,account,answers},index)=>({model,account,answers,score:rows[index].score})),
      },showToast));
      tools.append(save);
      panel.append(review(node,icon,questions,rows));
    }
    if (active) paint(true);
    else finish();
    return {panel,paint,finish};
  }

  async function begin(paperId,count) {
    if (controller) return;
    const targets = chosen().map(({id,model,name,wire,reasoningEffort,temperature})=>({id,model,name,wire,reasoningEffort,temperature}));
    if (!targets.length) return;
    controller = new AbortController();
    const {signal} = controller;
    let current;
    let received = 0;
    const total = targets.length * count;
    status.textContent = paperId ? "正在读取原卷…" : "正在生成试卷…";
    update();
    view.scrollIntoView({block:"start",behavior:"instant"});
    try {
      const response = await platform.request("/api/intelligence",{
        method:"POST",signal,headers:{"content-type":"application/json"},
        body:JSON.stringify({configs:targets,size:count,paperId}),
      });
      if (response.status === 404) throw new Error("请在 Magpie 中重新加载玉衡插件，启用新版测试服务");
      await readComparisonStream(response,event=>{
        if (event.type === "start") {
          const items = targets.map(({id,model,name})=>({id,model,name,account:id.startsWith("acct-") ? id : undefined,answers:[]}));
          test = {id:event.runId,at:Date.now(),questions:event.questions,targets:items};
          current = comparison(test,true);
          output.replaceChildren(current.panel);
          platform.refreshRankings();
        } else if (event.type === "answer") {
          const item = test?.targets.find(target=>target.id === event.id);
          if (!current || !item || item.answers.length !== event.index) throw new Error("答题顺序异常");
          item.answers.push(event.response);
          received++;
          current.paint(true);
        }
        status.textContent = `已返回 ${received} / ${total} · ${targets.length} 个目标`;
      },{signal});
      if (!signal.aborted && received !== total) throw new Error("未收到完整的答题结果");
      if (!signal.aborted) {
        const errors = test.targets.flatMap(t=>t.answers).filter(a=>a.error).length;
        status.textContent = errors ? `本轮结束 · ${errors} 题请求失败，可展开查看` : "本轮完成 · 得分按正确率计算";
      }
    } catch (error) {
      if (!signal.aborted) status.textContent = "测试中断 · " + error.message;
    } finally {
      if (signal.aborted) status.textContent = `已停止 · 已返回 ${received} / ${total}`;
      controller = null;
      current?.finish();
      platform.refreshTimeline();
      update();
    }
  }

  async function restore(recent) {
    if (!recent || test || controller) return;
    try {
      const saved = await platform.json("/api/timeline?id=" + recent.id);
      if (test || controller || !saved.questions) return;
      test = saved;
      const received = saved.targets.reduce((count,item)=>count+item.answers.length,0);
      const total = saved.questions.length * saved.targets.length;
      const outcome = saved.stopped ? "已停止" : saved.interrupted || saved.error ? "已中断" : "已结束";
      status.textContent = "最近一次 · " + new Date(saved.at).toLocaleString("zh-CN")
        + " · " + outcome + " · 已保存 " + received + " / " + total + " 道作答";
      output.replaceChildren(comparison(saved).panel);
    } catch (error) {
      if (!test && !controller) status.textContent = "最近一次测试读取失败 · " + error.message;
    }
  }
  ui.modeIntelligence.addEventListener("change",()=>{
    document.body.dataset.mode = "intelligence";
    ui.compareView.hidden = true;
    update();
  });
  start.addEventListener("click",()=>{
    if (controller) controller.abort();
    else void begin(undefined,size);
  });
  document.addEventListener("keydown",event=>{
    if (!ui.modeIntelligence.checked || event.isComposing || document.querySelector("dialog[open]")) return;
    if ((event.key === "Enter" && (event.metaKey || event.ctrlKey)) || (event.key === "Escape" && controller)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      start.click();
    }
  },true);
  window.addEventListener("pagehide",()=>controller?.abort());
  return {render,restore,busy:()=>Boolean(controller),history:run=>comparison(run).panel};
}
