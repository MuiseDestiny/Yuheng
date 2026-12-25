import { providerMark, accountLabel } from "./result-view.js";
import { animateDisclosure } from "./disclosure.js";
import { keepWorkspacePosition } from "./workspace-scroll.js";
import { formatFirstTokenDelay } from "../public/duration.js";
import { extractSvgOutput } from "../public/svg-output.js";

const qualityLabels = {candy:"正确率", intelligence:"正确率", audit:"接口评分", fingerprint:"指纹质量"};
const qualityRules = {
  candy:"答对得 70 分，答错得 0 分。空答案和请求失败总分为 0。自定义题和无法判定的答案不计分。",
  audit:"接口评分折算为 70 分。耗时和用量取首次成功的连通性检查，未完成的体检不计分。",
  fingerprint:"有效采样占 50 分，请求模型在参考库内的相对概率占 20 分。部分样本或库外模型略去概率项，无有效结果计 0 分。耗时取整组用时，用量取三次合计。指纹仅供参考。",
};
const count = n => Math.round(n).toLocaleString("zh-CN");

function scoreRule(kind, benchmark) {
  if (kind === "intelligence") return "每题等权，正确率折算为百分制。仅完整作答的目标参与排名，耗时和 Token 单列。按模型、供应商和账号分别排名，自动分配单列。历史总榜对各档试卷的得分取平均。";
  const grouping = "按模型、供应商和账号分别排名，自动分配单列。单项重测只替换本次对应结果，历史总榜保留每次得分。";
  if (kind === "pelican") return "每张图可评 1 至 5 星，再点一次当前星级即可清除。未评分的图片不参与均分。" + grouping;
  return qualityRules[kind] + "耗时占 20 分，Token 用量占 10 分。两项均按权重 × 基准 ÷（基准 + 实测值）计分，基准分别为 "
    + benchmark.ms / 1000 + " 秒和 " + count(benchmark.tokens) + " Tokens。缺失项不计权重，按剩余项折算为百分制。" + grouping;
}

export function createRankings({platform,node,icon,showToast}) {
  const panel = node("section","model-ranking");
  panel.setAttribute("aria-label","模型排名");
  const header = node("header","rank-header");
  const info = node("details","rank-info");
  const summary = node("summary");
  const rules = node("p");
  const title = node("h2","","模型排名");
  summary.title = "评分说明";
  summary.setAttribute("aria-label",summary.title);
  summary.append(title,icon("info"));
  info.append(summary,rules);
  animateDisclosure(info);
  const scope = node("div","rank-scope");
  scope.setAttribute("role","group");
  scope.setAttribute("aria-label","排名范围");
  const current = node("button","","本次参与");
  const history = node("button","","历史总榜");
  scope.append(node("i","rank-indicator"),current,history);
  header.append(info,scope);
  const body = node("div","rank-body");
  const note = node("p","rank-note");
  note.setAttribute("role","status");
  panel.append(header,body,note);
  let kind, data, revision = 0, historical = false;
  const stars = new Map();
  const saving = new Map();
  const lookups = new Map();

  function setScope(next) {
    if (historical !== next) body.scrollTop = 0;
    historical = next;
    scope.classList.toggle("history",next);
    current.setAttribute("aria-pressed",String(!next));
    history.setAttribute("aria-pressed",String(next));
    if (data) render();
  }
  current.addEventListener("click",()=>setScope(false));
  history.addEventListener("click",()=>setScope(true));
  setScope(false);

  function render() {
    const art = kind === "pelican";
    const rows = historical ? data.history : data.current;
    const table = node("table","rank-table");
    table.setAttribute("aria-label",historical ? "历史总榜" : "本次参与");
    const columns = ["排名","模型","供应商 / 账号",art ? "已评" : "计分",art ? "平均星级" : kind === "intelligence" ? "智力得分" : "综合分"];
    const labels = table.createTHead().insertRow();
    for (const column of columns) {
      const th = node("th","",column);
      th.scope = "col";
      labels.append(th);
    }
    const tbody = table.createTBody();
    let rank;
    for (const [i,row] of rows.entries()) {
      const tr = tbody.insertRow();
      const scored = row.score != null;
      if (i === 0 || rows[i-1].score !== row.score) rank = i+1;
      tr.classList.toggle("leading",rank === 1 && scored);
      tr.insertCell().append(node("span","rank-position",scored ? String(rank) : "—"));
      const info = platform.directory.get(row.model);
      const slash = row.model.indexOf("/");
      const model = node("strong","rank-name",row.model.slice(slash+1));
      model.title = row.model;
      const source = info?.source || (slash > 0 ? row.model.slice(0,slash) : "Magpie");
      const provider = node("div","rank-provider");
      const account = accountLabel(row.account,row.model,platform);
      const identity = node("span","rank-identity");
      identity.append(node("span","rank-source",source));
      if (account) identity.append(node("small","rank-account",account));
      provider.title = [source,account].filter(Boolean).join(" · ");
      provider.append(providerMark(info,platform,node,icon),identity);
      tr.insertCell().append(model);
      tr.insertCell().append(provider);
      const times = tr.insertCell();
      times.textContent = (historical ? row.count : row.count + "/" + row.total) + (art ? " 张" : " 次");
      const score = node("div","rank-value");
      if (scored) {
        if (art) score.append(icon("star"));
        score.append(node("strong","",row.score.toFixed(1)));
      } else score.append(row.label);
      tr.insertCell().append(score);
      if (!art && scored) {
        const metrics = tbody.insertRow();
        metrics.className = "rank-facts";
        const facts = metrics.insertCell();
        facts.colSpan = 5;
        const values = [qualityLabels[kind] + " " + Number(row.quality.toFixed(1)) + (kind === "audit" ? " 分" : "%")];
        if (row.ms != null) values.push((kind === "intelligence" ? "每题耗时 " : "平均耗时 ") + formatFirstTokenDelay(row.ms));
        if (row.tokens != null) values.push("平均 " + count(row.tokens) + " Tokens");
        facts.append(...values.map(value=>node("span","",value)));
      }
    }
    const empty = art ? "在绘图卡片或时间线中点击星星，即可参与排名。" : "完成测试后，有效结果会在这里排名。";
    const content = rows.length ? table : node("p","rank-empty",empty);
    keepWorkspacePosition(panel,()=>{
      body.replaceChildren(content);
      note.textContent = data.skipped ? "有 " + data.skipped + " 条记录无法读取，已跳过。" : "";
    },panel);
  }

  async function load(next) {
    const request = ++revision;
    if (kind !== next) {
      kind = next;
      panel.dataset.kind = kind;
      data = null;
      body.replaceChildren();
      info.open = false;
      rules.textContent = "正在读取评分说明…";
      setScope(false);
      note.textContent = "正在读取排名…";
    }
    try {
      const result = await platform.json("/api/ranking?kind=" + kind);
      if (request !== revision) return;
      data = result;
      rules.textContent = scoreRule(kind,data.benchmark);
      for (const {id,index,stars:value} of data.drawings || []) {
        const key = id + ":" + index;
        if (!saving.has(key)) sync(key,value);
      }
      if (kind === "pelican") {
        for (const meta of document.querySelectorAll(".drawing-meta")) meta.resolveLegacy?.();
      }
      render();
    } catch {
      if (request !== revision) return;
      const retry = node("button","link-button","重试");
      retry.addEventListener("click",()=>void load(kind));
      note.replaceChildren("暂时无法读取排名。",retry);
    }
  }

  function paint(group, preview) {
    const value = stars.get(group.dataset.rating) || 0;
    for (const [i,button] of [...group.children].entries()) {
      const n = i+1;
      button.classList.toggle("lit",n <= (preview ?? value));
      button.setAttribute("aria-pressed",String(n === value));
      button.title = value === n ? n + " 星，再次点击清除评分" : "评为 " + n + " 星";
      button.tabIndex = n === (value || 1) ? 0 : -1;
    }
  }
  function sync(key,value) {
    stars.set(key,value);
    for (const group of document.querySelectorAll(".drawing-rating")) {
      if (group.dataset.rating === key) paint(group);
    }
  }
  async function save(key,value) {
    const pending = saving.get(key);
    if (pending) {
      pending.latest = value;
      sync(key,value);
      return;
    }
    const [id,index] = key.split(":");
    let confirmed = stars.get(key) || 0;
    const edit = {latest:value};
    saving.set(key,edit);
    sync(key,value);
    try {
      while (confirmed !== edit.latest) {
        const next = edit.latest;
        await platform.json("/api/drawing-rating",{id,index:Number(index),stars:next});
        confirmed = next;
      }
    } catch {
      sync(key,confirmed);
      showToast("评分未能保存，请再试一次");
    } finally {
      saving.delete(key);
      if (kind === "pelican") void load(kind);
    }
  }
  function rating(id,index,value,label,image) {
    const key = id + ":" + index;
    if (!stars.has(key)) stars.set(key,value || 0);
    const group = node("div","drawing-rating");
    group.dataset.rating = key;
    group.setAttribute("role","group");
    group.setAttribute("aria-label",label + " 绘图评分");
    for (let n=1;n<=5;n++) {
      const button = node("button");
      button.type = "button";
      button.setAttribute("aria-label",n + " 星");
      button.append(icon("star"));
      button.addEventListener("pointerenter",()=>paint(group,n));
      button.addEventListener("click",()=>void save(key,stars.get(key) === n ? 0 : n));
      button.addEventListener("keydown",event=>{
        const next = {ArrowRight:n+1,ArrowUp:n+1,ArrowLeft:n-1,ArrowDown:n-1,Home:1,End:5,Delete:0}[event.key];
        if (next == null) return;
        event.preventDefault();
        const target = Math.min(5,Math.max(event.key === "Delete" ? 0 : 1,next));
        group.children[Math.max(0,target-1)].focus({preventScroll:true});
        void save(key,target);
      });
      group.append(button);
    }
    image?.addEventListener("error",()=>group.remove(),{once:true});
    group.addEventListener("pointerleave",()=>paint(group));
    paint(group);
    return group;
  }

  function drawingMeta(source) {
    const meta = node("div","drawing-meta");
    meta.append(source);
    return meta;
  }

  // Multiple old cards can come from the same snapshot. Read each full
  // record once during restoration, then release its SVG and answer text.
  async function resolveDrawing(record) {
    if (!lookups.has(record.id)) {
      const request = platform.json("/api/timeline?id=" + record.id);
      lookups.set(record.id, request.finally(()=>lookups.delete(record.id)));
    }
    const run = await lookups.get(record.id);
    return run.targets[record.index];
  }

  function bindCard(card,result,config) {
    const meta = card.modelId.parentElement;
    const image = card.preview.querySelector("img");
    if (meta.result === result && meta.image === image && meta.ready === !result.loading) return;
    meta.result = result;
    meta.image = image;
    meta.ready = !result.loading;
    meta.resolveLegacy = null;
    meta.querySelector(".drawing-rating")?.remove();
    if (!image || result.loading || result.pending || result.notice || result.error) return;
    const label = result.name + " " + card.modelId.textContent;
    if (/^\d{13}-[a-f0-9-]{36}(?:-pelican)?:\d+$/.test(result.measurementId)) {
      const [id,index] = result.measurementId.split(":");
      meta.append(rating(id,index,0,label,image));
      return;
    }
    // Old workspaces used an unrelated UUID. Only attach a saved drawing
    // after verifying the requested route and the complete SVG source.
    const account = result.id.startsWith("acct-") ? result.id : undefined;
    let resolving = false;
    meta.resolveLegacy = async () => {
      const record = data?.drawings?.find(entry=>entry.model === (config || result).model && entry.account === account);
      if (!record || resolving) return;
      resolving = true;
      try {
        const item = await resolveDrawing(record);
        if (meta.image !== image || meta.result !== result || image.parentElement !== card.preview) return;
        if (extractSvgOutput(item.text || item.answer) !== extractSvgOutput(result.text)) return;
        result.measurementId = record.id + ":" + record.index;
        meta.resolveLegacy = null;
        meta.append(rating(record.id,record.index,item.stars,label,image));
      } catch {
        resolving = false;
        if (meta.isConnected && meta.image === image) showToast("旧绘图评分暂时无法读取，可在时间线重试");
      }
    };
    void meta.resolveLegacy();
  }
  return {panel, load, rating, drawingMeta, bindCard};
}
