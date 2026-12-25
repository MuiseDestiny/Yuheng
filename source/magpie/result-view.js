import { outputSpeed } from "./speed.js";
import { formatFirstTokenDelay } from "../public/duration.js";
import { readUsage } from "../public/usage-metrics.js";
import { resultTokenCount } from "../public/benchmark.js";

function providerFallback(info) {
  if (info?.routing) return "git-compare-arrows";
  return info?.provider === "openai" ? "openai" : "server";
}

// Streaming updates reuse the image, including its fallback after a decode error.
const paintedMarks = new WeakMap();
export function renderProviderMark(mark, info, platform, node, icon) {
  const src = platform.icons.get(info?.provider);
  const fallback = providerFallback(info);
  const key = src?.startsWith("data:image/") ? src : fallback;
  if (paintedMarks.get(mark) === key) return;
  paintedMarks.set(mark, key);
  mark.setAttribute("aria-hidden", "true");
  function showFallback() {
    const symbol = icon(fallback);
    if (fallback === "openai") symbol.classList.replace("icon", "provider-logo");
    mark.replaceChildren(symbol);
  }
  if (key === fallback) return showFallback();
  const image = node("img");
  image.alt = "";
  image.draggable = false;
  image.addEventListener("error", () => {
    if (image.parentElement === mark) showFallback();
  }, {once:true});
  image.src = src;
  mark.replaceChildren(image);
}

export function providerMark(info, platform, node, icon) {
  const mark = node("span", "provider-mark");
  renderProviderMark(mark, info, platform, node, icon);
  return mark;
}

export function renderTargetSource(element, info) {
  if (element.title === info.title && element.textContent === info.subtitle) return;
  element.classList.remove("mono");
  element.classList.add("target-source");
  element.title = info.title;
  element.textContent = info.subtitle;
}

// History stores only opaque references. Resolve masked labels from the current catalog.
export function accountLabel(id, model, platform) {
  const info = platform.directory.get(model);
  if (!id?.startsWith("acct-")) return info?.routing ? "" : "自动分配";
  const label = platform.accounts.get(id)?.label;
  const suffix = "#" + id.slice(-6).toUpperCase();
  if (!label) return "指定账号 " + suffix;
  const duplicate = info?.accounts?.some(other=>other.ref && other.ref !== id && other.label === label);
  return duplicate ? suffix + " · " + label : label;
}

// The selected route is stable even when a gateway returns another model ID.
// Preserve both IDs in the tooltip while leaving room for the masked account.
export function targetInfo(config, platform, returnedModel = config.model) {
  const info = platform.directory.get(config.model);
  const account = platform.accounts.get(config.id);
  const model = config.model.slice(config.model.indexOf("/") + 1);
  const source = info?.source || info?.provider || (config.model.includes("/") && config.model.split("/")[0]) || "Magpie";
  const route = accountLabel(config.id,config.model,platform);
  const routeLabel = [source,route].filter(Boolean).join(" · ");
  const subtitle = config.name === model ? routeLabel : routeLabel + " · " + model;
  const title = [config.model,returnedModel !== config.model && "返回模型 " + returnedModel,subtitle].filter(Boolean).join("\n");
  return { source,route,routeLabel,subtitle,title,paused:account?.enabled === false, provider:info?.provider, routing:info?.routing };
}

// Keep the answer and expanded reasoning mounted during streaming updates.
export function mountResultDetail({ui,node,icon,platform,formatCount,formatMoney,verdictBadge}) {
  const {resultDialog:dialog,resultDialogHeading:heading,resultDetailModel:subtitle,resultDetailMeta:meta} = ui;
  const header = dialog.querySelector(".modal-heading");
  const mark = node("span","provider-icon");
  const verdict = node("div","detail-verdict");
  const paused = node("span","result-paused","已停用");
  const title = node("div","result-name");
  heading.tabIndex = -1;
  title.append(heading,paused);
  subtitle.className = "detail-route";
  subtitle.before(title);
  header.prepend(mark);
  header.lastElementChild.before(verdict);
  dialog.querySelector(".modal-content").prepend(meta);
  const metrics = node("dl","detail-metrics");
  function field(label) {
    const group = node("div"), term = node("dt","",label), data = node("dd"), value = node("span");
    data.append(value);
    group.append(term,data);
    metrics.append(group);
    return {term,value};
  }
  const elapsed = field("总耗时"), first = field("首字延迟"), rate = field("输出速率"), total = field("Token 用量");
  const breakdown = node("div","detail-usage");
  const cost = node("div","detail-cost");
  meta.replaceChildren(metrics,breakdown);
  dialog.querySelector(".modal-footer").prepend(cost);
  ui.resultReasoning.querySelector("summary").firstChild.textContent = "思考摘要";
  let previous;
  return (result,config,ms)=>{
    elapsed.value.textContent = formatFirstTokenDelay(ms);
    const info = targetInfo(config,platform,result.model);
    const speed = outputSpeed(result);
    const usage = readUsage(result.usage);
    const current = verdict.firstElementChild;
    const badge = result.loading && current?.dataset.state === "running" ? current : verdictBadge(result);
    renderProviderMark(mark, info, platform, node, icon);
    renderTargetSource(subtitle, info);
    const key = JSON.stringify([result.id,result.name,info,badge.dataset?.state,result.firstTokenMs,speed,usage,result.cost]);
    if (key === previous) return;
    previous = key;
    heading.textContent = result.name;
    heading.title = info.title;
    paused.hidden = !info.paused;
    if (badge !== current) verdict.replaceChildren(badge);
    first.value.textContent = formatFirstTokenDelay(result.firstTokenMs);
    rate.term.textContent = speed?.metric || "输出速率";
    rate.value.textContent = speed?.value || "—";
    rate.value.title = speed?.title || "";
    total.value.textContent = formatCount(resultTokenCount(result.usage));
    breakdown.replaceChildren();
    function tokens(label,value,subset,count) {
      if (value === null && count === null) return;
      const item = node("span","",label + " " + formatCount(value));
      if (count !== null) item.append(node("span","",`（含${subset} ${formatCount(count)}）`));
      breakdown.append(item);
    }
    tokens("输入",usage.inputTokens,"缓存",usage.cachedInputTokens);
    tokens("输出",usage.outputTokens,"推理",usage.reasoningTokens);
    cost.hidden = !Number.isFinite(result.cost?.usd);
    cost.textContent = cost.hidden ? "" : (result.cost.complete ? "估算费用 " : "基准估算 ") + formatMoney(result.cost.usd);
    cost.title = result.cost?.complete ? "美元" : "美元 · 缓存信息不全或未计缓存写入加价";
  };
}

export function arrangeResult(node, {row,model,answer,verdict,actions,history,average,cost,duration,firstToken,tokens,name}) {
  const paused = node("span","result-paused","已停用");
  const title = node("div","result-name");
  name.replaceWith(title);
  title.append(name,paused);
  const outcome = node("div","result-outcome");
  outcome.append(answer,verdict);

  const metrics = node("dl","result-metrics");
  const speed = node("span","row-speed");
  const cache = node("span","row-cache");
  function metric(label,value) {
    const field = node("div");
    const term = node("dt","",label);
    const data = node("dd");
    data.append(value);
    field.append(term,data);
    metrics.append(field);
    return term;
  }
  metric("总耗时",duration);
  metric("首字延迟",firstToken);
  const speedLabel = metric("输出速率",speed);
  metric("Token 用量",tokens);
  const cacheLabel = metric("缓存命中",cache);

  const foot = node("div","result-foot");
  const recent = node("div","result-recent");
  const recentLabel = node("span","recent-label");
  recent.append(recentLabel,history,average);
  foot.append(recent,cost);
  row.append(model,outcome,metrics,foot,actions);
  return {paused,speed,cache,speedLabel,cacheLabel,metrics,recentLabel,recent,foot};
}

export function updateResultFields(el, result, usage, cacheFraction, formatCount, formatPercent) {
  const speed = outputSpeed(result);
  el.speedLabel.textContent = speed?.metric || "输出速率";
  el.speed.textContent = speed?.value || "—";
  el.speed.title = speed?.title || "需要接口返回输出 Token 和有效耗时";
  const countOnly = cacheFraction === null && usage.cachedInputTokens !== null;
  el.cacheLabel.textContent = countOnly ? "缓存 Token" : "缓存命中";
  el.cache.textContent = countOnly ? formatCount(usage.cachedInputTokens) : formatPercent(cacheFraction);
  el.cache.title = el.tokens.title;
  el.answer.hidden = result.pending || (result.loading && !result.text);
  el.metrics.hidden = Boolean(result.pending);
  el.cost.hidden = !Number.isFinite(result.cost?.usd);
  const n = el.history.childElementCount;
  el.recent.hidden = n === 0 || (result.loading && n === 1);
  el.recentLabel.textContent = "最近 " + n + " 次";
  el.average.hidden = !el.average.querySelector(".average-value") || n < 2;
  el.foot.hidden = el.cost.hidden && el.recent.hidden;
}
