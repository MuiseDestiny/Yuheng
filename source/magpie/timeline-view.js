import { HISTORY_LABELS } from "../public/answer-history.js";
import { AUDIT_STATUS_LABELS } from "../public/audit-view.js";
import { formatDuration, formatFirstTokenDelay } from "../public/duration.js";
import { extractSvgOutput } from "../public/svg-output.js";
import { percentage, rankingTable } from "./fingerprint-view.js";
import { outputSpeed } from "./speed.js";
import { gatewayReport } from "./audit.js";
import { animateDisclosure } from "./disclosure.js";
import { keepWorkspacePosition } from "./workspace-scroll.js";

const modes = {
  intelligence:["智力测试","brain-circuit"],
  pelican:["鹈鹕测试","bird"], candy:["糖果测试","candy"],
  audit:["接口体检","stethoscope"], fingerprint:["指纹测试","fingerprint-pattern"],
};
const efforts = { none:"关闭", low:"低", medium:"中", high:"高", xhigh:"极高" };
const join = parts => parts.filter(Boolean).join(" · ");
const date = new Intl.DateTimeFormat("zh-CN", { year:"numeric", month:"long", day:"numeric" });
const time = new Intl.DateTimeFormat("zh-CN", { hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" });

function tone(run, item) {
  if (run.error || run.interrupted || run.stopped || item?.level === "incomplete" || item?.summary?.level === "incomplete") return "warning";
  if (["unscorable","error","empty"].includes(item?.state)) return "warning";
  if (item?.state === "incorrect") return "error";
  if (item?.state === "correct") return "success";
  if (!item && run.targets.some(t => ["error","empty"].includes(t.state))) return "warning";
  return "";
}

function outcome(run, item) {
  if (run.unreadable) return "记录无法读取";
  if (!item?.state && !item?.summary) {
    if (run.stopped) return "已停止";
    if (run.interrupted) return "已中断";
    if (run.error) return "失败";
  }
  if (!item && run.targets.length > 1) {
    const count = run.targets.length;
    const number = state => run.targets.filter(target => target.state === state).length;
    if (run.kind === "fingerprint") return run.targets.filter(t => t.top).length + " / " + count + " 获得排名";
    const failed = number("error") + number("empty");
    if (failed) return failed + " / " + count + " 未完成";
    if (run.kind === "candy" && !run.conversation) {
      return run.custom ? count + " 个需核对" : number("correct") + " / " + count + " 正确";
    }
    return count + " 个目标";
  }
  const target = item || run.targets[0];
  if (run.kind === "intelligence") return target.state === "scored" ? target.correct + "/" + run.size + " 正确" : "未完成";
  if (run.kind === "pelican" && target.state === "unscored" && (!target.label || target.label === "需核对")) return "";
  if (run.kind === "audit") {
    if ((target.summary?.level ?? target.level) === "incomplete") return "未完成";
    return (target.summary?.overallScore ?? target.score) + " 分";
  }
  if (run.kind === "fingerprint") {
    const top = target.top || target.candidates?.[0];
    if (!top) return target.state === "not_model" ? "序列特征不符" : "样本不足";
    return join([top.name, Number.isFinite(top.probability) ? percentage(top.probability) : "部分样本"]);
  }
  return target.label || HISTORY_LABELS[target.state] || "未完成";
}

export function mountTimeline(workspace, { platform, node, icon, drawingPreview, rankings, intelligence }) {
  const panel = node("section","timeline");
  panel.setAttribute("aria-label","测试时间线");
  const title = node("header","tl-header");
  const count = node("span","tl-count");
  title.append(node("h2","","测试时间线"),count,node("small","","仅保存在本机"));
  const archive = node("button","subtle-button tl-archive","旧体检记录");
  archive.hidden = true;
  title.append(archive);
  const list = node("div","tl-list");
  const message = node("p","tl-message","正在读取记录…");
  message.setAttribute("role","status");
  const more = node("button","subtle-button tl-more","查看更早的记录");
  more.hidden = true;
  panel.append(title,list,message,more);
  workspace.append(panel);

  function identity(item) {
    const account = item.account && (platform.accounts.get(item.account)?.label || "指定账号");
    return join([item.model, account, item.paused && "已停用"]);
  }
  function disclosure(label, ...children) {
    const section = node("details","tl-sub");
    const summary = node("summary");
    summary.append(icon("chevron-right"),label);
    section.append(summary, ...children);
    animateDisclosure(section);
    return section;
  }
  function renderTarget(run, item, index) {
    const block = node("article","tl-target");
    const head = node("div","tl-target-head");
    const status = outcome(run,item);
    head.append(node("strong","",identity(item)));
    if (status) {
      const verdict = node("span","",status);
      verdict.dataset.tone = tone(run,item);
      head.append(verdict);
    }
    const meta = [item.effort && "思考" + efforts[item.effort], item.wire==="auto" ? "自动协议" : item.wire, Number.isFinite(item.temperature) && "温度 " + item.temperature,
      run.conversation ? "多轮长对话" : run.cacheProbe && "长前缀缓存探测",
      item.bankDate && "参考库 " + item.bankDate.slice(0,10),
      Number.isFinite(item.used) && item.used + "/3 有效",
      Number.isFinite(item.totalMs) && "耗时 " + formatDuration(item.totalMs),
      Number.isFinite(item.firstTokenMs) && "首字 " + formatFirstTokenDelay(item.firstTokenMs),
      outputSpeed(item)?.label, Number.isFinite(item.usage?.totalTokens) && item.usage.totalTokens.toLocaleString() + " Tokens"].filter(Boolean);
    block.append(head);
    if (meta.length) {
      const facts = node("small","tl-meta");
      facts.append(...meta.map(text => node("span","",text)));
      block.append(facts);
    }
    if (item.note) block.append(node("p","tl-error",item.note));
    if (run.kind === "pelican") {
      const text = item.text || extractSvgOutput(item.answer);
      if (text) {
        const preview = drawingPreview(text,identity(item),run.at,item);
        if (!preview.disabled && item.state === "unscored") {
          head.append(rankings.rating(run.id,index,item.stars,identity(item),preview.querySelector("img")));
        }
        block.append(preview,disclosure("查看源码",node("pre","",text)));
      } else {
        block.append(node("p","tl-note",run.compact ? "旧记录未保存完整 SVG，无法预览。" : "本次未收到绘图。"));
      }
    } else if (run.compact) {
      block.append(node("p","tl-note", item.answer ? "旧记录仅保留摘要 · " + item.answer : "旧记录仅保留摘要"));
    } else if (item.text) {
      block.append(node("pre","tl-answer",item.text));
    }
    if (item.reasoning) block.append(disclosure("思考摘要",node("pre","",item.reasoning)));
    const report = item.summary ? gatewayReport(item) : item;
    if (report !== item) block.append(node("p","tl-note","旧版分数包含网关鉴权。按适用项折算为 " + report.summary.overallScore + " 分。"));
    if (report.summary?.label) block.append(node("p","tl-note",report.summary.label));
    for (const check of report.checks || []) {
      const line = node("div","tl-check");
      line.append(node("strong","",check.title),node("span","",AUDIT_STATUS_LABELS[check.status]));
      if (check.evidence) line.append(node("p","",check.evidence));
      const details = [...new Set([check.scoreReason,...check.details].filter(Boolean))];
      if (details.length) line.append(disclosure("查看依据",node("pre","",details.join("\n"))));
      block.append(line);
    }
    if (item.samples?.length) {
      const samples = node("div","tl-samples");
      item.samples.forEach((s,i)=>{
        const tile = node("div");
        tile.append(node("small","","采样 " + (i+1) + (s.state==="running" ? " · 中断" : "")),
          node("span",s.error ? "tl-error" : "",s.error || s.count + " / " + s.expected));
        samples.append(tile);
      });
      block.append(samples);
    }
    if (item.candidates?.length) {
      const caption = (item.completeRanking ? "全部候选 · " : "仅保留前 ") + item.candidates.length + (item.completeRanking ? "" : " 名");
      block.append(disclosure(caption, ...rankingTable(node,item.candidates,caption)));
    }
    return block;
  }

  function createRow(run) {
    const row = node(run.unreadable ? "div" : "details","tl-run");
    row.dataset.id = run.id;
    row.dataset.kind = run.kind || "unknown";
    const summary = node(run.unreadable ? "div" : "summary","tl-summary");
    const clock = node("time","",time.format(run.at));
    clock.dateTime = new Date(run.at).toISOString();
    summary.append(clock);
    row.append(summary);
    if (run.unreadable) {
      summary.append(node("span","tl-error",outcome(run)));
      return row;
    }
    const [name, symbol] = modes[run.kind];
    const heading = node("span","tl-kind");
    heading.append(icon(symbol),node("strong","",name));
    if (run.size) heading.append(node("small","",run.size + " 题"));
    if (run.rounds) heading.append(node("small","","第 " + run.round + "/" + run.rounds + " 轮"));
    if (run.compact) heading.append(node("small","tl-compact","摘要"));
    if (run.custom) heading.append(node("small","","自定义"));
    const models = node("span","tl-models",run.targets.map(identity).join("、"));
    models.title = models.textContent;
    summary.append(heading);
    const status = outcome(run);
    if (status) {
      const result = node("span","tl-outcome",status);
      result.title = status;
      result.dataset.tone = tone(run,run.targets.length === 1 ? run.targets[0] : null);
      summary.append(result);
    }
    summary.append(models,icon("chevron-down"));
    const body = node("div","tl-detail");
    const reveal = node("div","tl-reveal");
    const clip = node("div","tl-clip");
    clip.append(body);
    reveal.append(clip);
    row.append(reveal);
    animateDisclosure(row,{reveal});
    let loading = false;
    row.addEventListener("toggle", async () => {
      if (!row.open || loading || body.querySelector("article")) return;
      body.textContent = "正在读取详情…";
      loading = true;
      try {
        const detail = await platform.json("/api/timeline?id=" + run.id);
        if (!detail.compact) heading.querySelector(".tl-compact")?.remove();
        if (detail.kind === "intelligence") body.replaceChildren(intelligence.history(detail));
        else body.replaceChildren(...detail.targets.map((item,index) => renderTarget(detail,item,index)));
        if (detail.prompt) body.prepend(disclosure("本次提示词",node("pre","",detail.prompt)));
        if (detail.error) body.prepend(node("p","tl-error",detail.error));
      } catch {
        body.textContent = "读取失败，收起后重新展开可重试。";
      } finally { loading = false; }
    });
    return row;
  }

  // Insert only new records. Keep expanded reports, keyboard focus and nested
  // scroll positions intact when another round finishes or older rows load.
  const seen = new Set();
  const category = () => document.querySelector(".mode-switch input:checked").id.slice(4).toLowerCase();
  let kind = category();
  function insert(run) {
    if (seen.has(run.id)) return;
    const day = date.format(run.at);
    let group = Array.from(list.children).find(el => el.dataset.day === day);
    if (!group) {
      group = node("section","tl-day");
      group.dataset.day = day;
      group.dataset.at = run.at;
      group.append(node("h3","",day));
      list.insertBefore(group, Array.from(list.children).find(el => Number(el.dataset.at) < run.at) || null);
    }
    const next = Array.from(group.children).find(el => el.dataset.id < run.id);
    group.insertBefore(createRow(run),next || null);
    seen.add(run.id);
  }
  let loading = false, refreshAgain = false, failed = false, timer;
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting) && !failed) void load(true);
  }, {root:workspace.closest(".workspace-scroll"),rootMargin:"200px"});
  async function load(older = false) {
    if (!older) void rankings.load(category());
    if (loading) { if (!older) refreshAgain = true; return; }
    loading = true;
    observer.disconnect();
    const cursor = older && list.lastElementChild?.lastElementChild?.dataset.id;
    const requested = kind;
    try {
      const page = await platform.json("/api/timeline?kind=" + requested + (cursor ? "&before=" + cursor : ""));
      if (requested !== kind) return;
      if (kind === "intelligence" && !older) void intelligence.restore(page.items.find(item=>item.kind === kind));
      keepWorkspacePosition(panel, () => {
        page.items.forEach(insert);
        count.textContent = String(page.count);
        message.textContent = page.warning || (page.count ? "" : "测试结束后，可在这里回看每次结果。");
        more.hidden = cursor ? !page.more : seen.size >= page.count;
        more.textContent = "查看更早的记录";
      });
      failed = false;
      // When WebKit cancels a stream, its local file may still be settling.
      clearTimeout(timer);
      if (page.pending) timer = setTimeout(() => load(), 1200);
    } catch {
      if (requested !== kind) return;
      failed = true;
      message.textContent = "测试记录暂时无法读取。";
      more.hidden = false;
      more.textContent = "重试";
    } finally {
      loading = false;
      if (refreshAgain) { refreshAgain = false; void load(); }
      else if (!more.hidden && !failed) observer.observe(more);
    }
  }
  more.addEventListener("click",() => void load(!failed));
  function changeKind(next) {
    if (kind === next) return;
    kind = next;
    archive.hidden = category() !== "intelligence";
    archive.textContent = kind === "audit" ? "返回智力测试" : "旧体检记录";
    title.querySelector("h2").textContent = kind === "audit" ? "旧体检记录" : "测试时间线";
    clearTimeout(timer);
    seen.clear();
    list.replaceChildren();
    count.textContent = "";
    message.textContent = "正在读取记录…";
    more.hidden = true;
    void load();
  }
  archive.addEventListener("click",()=>changeKind(kind === "audit" ? category() : "audit"));
  document.querySelector(".mode-switch").addEventListener("change",()=>changeKind(category()));
  platform.refreshTimeline = () => kind === "audit" ? changeKind(category()) : void load();
  platform.refreshRankings = () => void rankings.load(category());
  platform.refreshTimeline();
}
