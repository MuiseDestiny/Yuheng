import { readComparisonStream } from "../public/ndjson.js";
import { renderTargetSource, targetInfo, renderProviderMark } from "./result-view.js";
import { animateDisclosure } from "./disclosure.js";
import { fingerprintTone } from "./fingerprint-match.js";
import { errorTrigger } from "./error-popover.js";

const key = "apicheck.fingerprints.v1";
const labels = { scored:"完成", partial:"部分样本", not_model:"序列特征不符", unscorable:"样本不足" };

export function percentage(value) {
  if (!Number.isFinite(value)) return "—";
  if (value > 0 && value < 0.001) return "<0.1%";
  return (100 * value).toFixed(1) + "%";
}

export function rankingTable(node, candidates, caption) {
  const calibrated = Number.isFinite(candidates[0].probability);
  const table = node("ol","fp-ranking");
  table.classList.toggle("has-probabilities",calibrated);
  table.tabIndex = 0;
  table.setAttribute("aria-label",caption);
  for (const [index,entry] of candidates.entries()) {
    const line = node("li");
    line.append(node("span","fp-rank",String(index+1)), node("span","fp-candidate",entry.name));
    if (calibrated) {
      const track = node("span","fp-track");
      track.setAttribute("aria-hidden","true");
      const value = Number.isFinite(entry.probability) ? Math.max(0,Math.min(1,entry.probability)) : 0;
      track.style.setProperty("--share",(value*100)+"%");
      line.append(track,node("span","fp-percent",percentage(entry.probability)));
    }
    table.append(line);
  }
  const note = candidates[0].probability == null ? "当前样本仅支持排序，没有校准概率。" : "百分比为参考库内相对概率，不包含库外模型。";
  return [table, node("small","",note)];
}

export function fingerprintView({ui, platform, configs, selectedIds, icon, node, showToast, update}) {
  const tab = node("label","mode-option");
  tab.htmlFor = "modeFingerprint";
  const radio = node("input");
  Object.assign(radio,{type:"radio", name:"mode", id:tab.htmlFor, value:"fingerprint"});
  const mark = node("span","mode-icon"), caption = node("span","mode-text");
  mark.append(icon("fingerprint-pattern"));
  caption.append(node("strong","","指纹测试"));
  tab.append(radio,mark,caption);
  document.querySelector(".mode-switch").append(tab);
  const start = node("button","primary-button");
  start.id = "fingerprintStart";
  start.setAttribute("aria-keyshortcuts","Control+Enter Meta+Enter");
  ui.startTest.after(start);

  const view = node("section","fingerprint-view");
  view.id = "fingerprintView";
  const intro = node("section","fp-intro");
  const heading = node("div","fp-heading");
  const bank = node("span","fp-bank","读取本地参考库…");
  bank.setAttribute("role","status");
  const retryBank = node("button","link-button fp-bank-retry","重试");
  retryBank.type = "button";
  retryBank.hidden = true;
  retryBank.setAttribute("aria-label","重试加载指纹参考库");
  const bankStatus = node("div","fp-bank-status");
  bankStatus.append(bank,retryBank);
  heading.append(node("h2","","模型指纹"),bankStatus);
  const info = node("p","","每个目标采样 3 次，与本地参考库比对数字分布和序列特征。排名仅供参考，不能证明模型身份。");
  const estimate = node("p","fp-estimate");
  const status = node("div","fp-status");
  status.setAttribute("role","status");
  intro.append(heading,info,estimate);
  const list = node("div","fp-list");
  view.append(intro,status,list);
  ui.compareView.after(view);
  const saved = JSON.parse(platform.local.getItem(key) || "{}");
  const running = new Map();
  const cards = new Map();
  const expanded = new Set();
  const batch = new Map();
  let reference, loadingReference, controller, lastView, initialSelection;
  const chosen = () => configs().filter(c => selectedIds().has(c.id));
  function paintSample(tile, index, sample, finished) {
    const failed = sample?.error || sample?.state === "failed";
    const active = sample?.state === "running" && !failed;
    const state = failed ? "失败" : active ? "采集中" : sample ? "已返回" : finished ? "未采集" : "准备中";
    const label = "采样 " + (index + 1);
    const counter = sample ? `${sample.count} / ${sample.expected}` : "—";
    tile.dataset.state = active ? "running" : failed ? "failed" : sample ? "done" : "idle";
    tile.querySelector("small").textContent = label + " · " + state;
    tile.querySelector("span").textContent = counter;
    if (active && sample.expected > 0) {
      const value = Math.min(sample.expected, Math.max(0, sample.count));
      tile.style.setProperty("--sample-progress", (100 * value / sample.expected) + "%");
      tile.setAttribute("role","progressbar");
      tile.setAttribute("aria-label",label);
      tile.setAttribute("aria-valuemax",String(sample.expected));
      tile.setAttribute("aria-valuenow",String(value));
      tile.setAttribute("aria-valuetext",state + " " + counter);
    } else {
      for (const attr of ["role","aria-label","aria-valuemax","aria-valuenow","aria-valuetext"]) tile.removeAttribute(attr);
    }
    if (sample?.error) tile.append(errorTrigger(node,"fp-error",sample.error,
      [sample.error,sample.detail].filter(Boolean).join("\n\n")));
  }
  function resultCard(config, info, nextOnly) {
    const item = node("article","fp-card");
    const targetLabel = config.name + " · " + info.subtitle;
    item.setAttribute("aria-label",targetLabel + " 的指纹测试");
    const title = node("div","fp-heading");
    const retry = node("button","subtle-button fp-retry");
    retry.append(icon("rotate-ccw"),node("span","","重新检测"));
    retry.title = "重新检测 " + targetLabel;
    retry.setAttribute("aria-label",retry.title);
    retry.addEventListener("click",() => {
      const next = configs().find(c => c.id === config.id);
      if (!controller && next) void run([next],retry);
    });
    const identity = node("div","fp-identity");
    const mark = node("span","provider-icon");
    const target = node("div","fp-target");
    const name = node("div","result-name");
    name.append(node("strong","",config.name));
    if (info.paused) name.append(node("span","result-paused","已停用"));
    target.title = config.name + "\n" + info.title;
    const source = node("small","fp-source");
    target.append(name,source);
    if (nextOnly) target.append(node("small","fp-next","下次已选 · 未参加本轮"));
    identity.append(mark,target);
    title.append(identity,retry);
    item.append(title);
    return {item,retry,targetLabel,source,mark};
  }
  function renderResult(card, id, result) {
    const {item,targetLabel} = card;
    // Keep the heading and retry button mounted while swapping the result.
    while (item.childElementCount > 1) item.lastElementChild.remove();
    card.result = result;
    card.tiles = null;
    if (!result) {
      item.append(node("p","fp-note","等待开始"));
      return;
    }
    const samples = node("div","fp-samples");
    card.tiles = samples.children;
    for (let index = 0; index < 3; index++) {
      const sample = result.samples?.[index];
      const tile = node("div","fp-sample");
      tile.append(node("small"),node("span"));
      paintSample(tile,index,sample,result.decision);
      samples.append(tile);
    }
    let content = item;
    const candidates = result.candidates || [];
    let restoreRanking;
    if (candidates.length) {
      const top = candidates[0];
      const disclosure = node("details","fp-disclosure");
      disclosure.dataset.tone = fingerprintTone(result);
      const summary = node("summary","fp-match");
      const match = node("span","fp-top");
      const score = Number.isFinite(top.probability) ? percentage(top.probability)
        : result.decision === "partial" ? `部分样本 ${result.used}/3` : "仅排名";
      const model = node("span","fp-match-model");
      model.append(node("span","","最接近"),node("strong","",top.name));
      const probability = node("span","fp-probability");
      if (Number.isFinite(top.probability)) probability.append(node("span","fp-probability-label","库内概率"));
      probability.append(node("span","fp-score",score));
      match.append(model,probability);
      const caption = result.completeRanking ? `全部候选 · ${candidates.length}` : `历史记录 · 仅保存前 ${candidates.length} 名`;
      summary.append(match,icon("chevron-down"));
      summary.title = "查看采样详情和候选排名";
      summary.setAttribute("aria-label",targetLabel + "，最接近 " + top.name + "，" + score + "，" + summary.title);
      const details = node("div","fp-details");
      details.setAttribute("role","region");
      details.setAttribute("aria-label",targetLabel + " 的采样与排名");
      disclosure.append(summary,details);
      item.append(disclosure);
      content = details;
      function showRanking() {
        if (details.querySelector(".fp-ranking")) return;
        const header = node("div","fp-rank-heading");
        header.append(node("strong","fp-expanded-title",caption),
          node("small","",Number.isFinite(top.probability) ? "库内相对概率" : "仅排名"));
        details.append(header,...rankingTable(node,candidates,caption));
      }
      animateDisclosure(disclosure,{prepare:showRanking,remember:open=>{
        if (open) expanded.add(id);
        else expanded.delete(id);
      }});
      disclosure.open = expanded.has(id);
      if (disclosure.open) restoreRanking = showRanking;
    }
    if (result.decision) {
      const meta = node("div","fp-sample-heading");
      const label = candidates.length ? "采样详情" : labels[result.decision];
      meta.append(node("strong","",label),node("span","",`${result.used}/3 有效`),
        node("time","",new Date(result.at).toLocaleString("zh-CN",{hour12:false})));
      content.append(meta);
    }
    content.append(samples);
    if (result.bankDate && result.bankDate !== reference?.date) content.append(node("small","fp-note","参考库 " + result.bankDate.slice(0,10)));
    if (result.decision && !candidates.length) item.append(node("p","fp-note",
      result.decision === "not_model" ? "数字变化模式与库内样本不符，本轮不排名。" : "没有足够的有效数字生成排名。"));
    restoreRanking?.();
  }
  function render() {
    if (!radio.checked) return;
    const targets = chosen();
    const plan = controller ? [...batch.values()] : targets;
    const paused = plan.filter(t => platform.accounts.get(t.id)?.enabled === false).length;
    estimate.textContent = plan.length ? `${controller ? "本轮 " : ""}${plan.length} 个目标 · 计划 ${3*plan.length} 次采样 · 将消耗模型额度${paused ? " · 含 " + paused + " 个停用账号" : ""}` : "请从左侧勾选模型或指定账号。";
    start.disabled = !controller && (!targets.length || !reference);
    start.dataset.stopping = String(Boolean(controller));
    start.replaceChildren(icon(controller ? "square":"fingerprint-pattern"),node("span","",controller ? "停止检测":"开始检测"));
    const signature = JSON.stringify(targets.map(c => [c.id,c.name,c.wire,c.reasoningEffort]));
    if (lastView && lastView !== signature && !controller) {
      batch.clear();
      status.textContent = "";
    }
    lastView = signature;
    // Follow the catalog order even when only one route is being retried.
    const visible = configs().filter(c => selectedIds().has(c.id) || batch.has(c.id));
    const visibleIds = new Set(visible.map(c => c.id));
    for (const [id,card] of cards) {
      if (visibleIds.has(id)) continue;
      card.item.remove();
      cards.delete(id);
    }
    for (const [index,current] of visible.entries()) {
      const {id} = current;
      const config = batch.get(id) || current;
      const result = running.get(id) || saved[id];
      const info = targetInfo(config,platform);
      const nextOnly = Boolean(controller && !batch.has(id) && !initialSelection.has(id));
      const headerKey = JSON.stringify([config.name,info,nextOnly,reference?.date]);
      let card = cards.get(id);
      if (card?.headerKey !== headerKey) {
        card?.item.remove();
        card = resultCard(config,info,nextOnly);
        card.headerKey = headerKey;
        cards.set(id,card);
      }
      if (card.result !== result || !card.item.isConnected) renderResult(card,id,result);
      renderProviderMark(card.mark, info, platform, node, icon);
      renderTargetSource(card.source, info);
      card.retry.disabled = Boolean(controller || !reference);
      const at = list.children[index];
      if (at !== card.item) list.insertBefore(card.item,at || null);
    }
  }
  async function run(targets,retry) {
    if (controller) { controller.abort(); return; }
    if (!targets.length || !reference) return;
    const retryTop = retry?.getBoundingClientRect().top;
    controller = new AbortController();
    const {signal} = controller;
    initialSelection = new Set(selectedIds());
    batch.clear();
    for (const config of targets) {
      batch.set(config.id,config);
      running.set(config.id,{samples:[]});
    }
    try {
      status.textContent = "正在准备采样…";
      update();
      // A sticky heading can be far below the start of a long ranking. Keep
      // the clicked button in place once, before any streamed progress arrives.
      if (retry) {
        const button = cards.get(targets[0].id).retry;
        const shift = button.getBoundingClientRect().top - retryTop;
        if (shift) list.closest(".workspace-scroll").scrollTop += shift;
      }
      const response = await platform.request("/api/fingerprint",{
        method:"POST",signal,headers:{"content-type":"application/json"},
        body:JSON.stringify({retry:Boolean(retry),configs:targets.map(({id,model,wire,reasoningEffort})=>({id,model,wire,reasoningEffort}))}),
      });
      await readComparisonStream(response,event=>{
        if (event.type === "start") platform.refreshRankings();
        if (event.type === "sample" && running.has(event.id)) {
          const {index,count,expected,state} = event;
          const sample = {count,expected,state};
          running.get(event.id).samples[index] = sample;
          const tile = cards.get(event.id)?.tiles?.[index];
          if (tile) paintSample(tile,index,sample);
        } else if (event.type === "rating" && running.has(event.result.id)) {
          const {id} = event.result;
          expanded.delete(id);
          saved[id] = {...event.result,bankDate:reference.date};
          running.delete(id);
          const recent = Object.values(saved).sort((a,b)=>b.at-a.at).slice(0,64);
          platform.local.setItem(key,JSON.stringify(Object.fromEntries(recent.map(r=>[r.id,r]))));
          render();
        }
        const summary = `正在检测 · 已完成 ${targets.length - running.size} / ${targets.length} 个目标`;
        if (status.textContent !== summary) status.textContent = summary;
      },{signal});
      if (!signal.aborted && running.size) throw new Error("缺少目标结果");
      if (!signal.aborted) {
        const scored = targets.filter(c=>saved[c.id]?.candidates?.length).length;
        status.textContent = `本轮已结束 · ${scored} / ${targets.length} 个目标获得排名`;
      }
    } catch (error) {
      if (!signal.aborted) {
        status.textContent = "检测中断 · " + error.message;
        showToast(status.textContent);
      }
    } finally {
      platform.refreshTimeline();
      if (signal.aborted) status.textContent = "已停止 · 未完成的目标保留上一次结果";
      running.clear();
      controller = null;
      update();
    }
  }
  start.addEventListener("click",()=>void run(chosen()));
  async function loadReference() {
    if (reference || loadingReference) return;
    loadingReference = true;
    retryBank.disabled = true;
    bank.textContent = "读取本地参考库…";
    try {
      const response = await platform.request("/api/reference",{signal:AbortSignal.timeout(5000)});
      if (!response.ok) throw new Error("参考库请求失败");
      const data = await response.json();
      if (!Number.isSafeInteger(data.count) || data.count <= 0 || typeof data.date !== "string" || !data.date) {
        throw new Error("参考库信息无效");
      }
      reference = data;
      bank.textContent = `本地库 · ${data.count} 个模型 · ${data.date.slice(0,10)}`;
    } catch {
      bank.textContent = "参考库加载失败";
    } finally {
      loadingReference = false;
      retryBank.hidden = Boolean(reference);
      retryBank.disabled = false;
      render();
    }
  }
  retryBank.addEventListener("click",loadReference);
  radio.addEventListener("change",()=>{
    document.body.dataset.mode = "fingerprint";
    ui.compareView.hidden = true;
    update();
    void loadReference();
  });
  document.addEventListener("keydown",event=>{
    if (!radio.checked || event.isComposing || document.querySelector("dialog[open]")) return;
    if ((event.key === "Enter" && (event.metaKey || event.ctrlKey)) || (event.key === "Escape" && controller)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      start.click();
    }
  },true);
  return { render, radio, busy:()=>Boolean(controller) };
}
