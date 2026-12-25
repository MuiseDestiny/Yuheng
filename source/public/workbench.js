import { MAX_MODELS, createBenchmarkExport, judgeResult, normalizeAnswer, normalizeSavedConfigs, resultTokenCount, summarizeResults } from "./benchmark.js";
import { readComparisonStream } from "./ndjson.js";
import { createResultSnapshot, restoreResultSnapshot, settleInterruptedResult } from "./result-state.js";
import { createRunCoordinator } from "./run-coordinator.js";
import { createRenderBatcher } from "./render-batcher.js";
import { limitSelectedIds, resolveSelectedIds } from "./selection-state.js";
import { applyBatchConfigUpdates } from "./batch-config.js";
import { parseConfigText } from "./config-parser.js";
import { modelIssue } from "./model-issue.js";
import { formatDuration, formatFirstTokenDelay } from "./duration.js";
import { renderMarkdownInto } from "./markdown-runtime.js";
import { HISTORY_LABELS, HISTORY_WINDOW, appendHistoryEntry, createHistoryEntry, describeHistory, entriesFor, formatHistoryTime, normalizeHistory, seedHistory, sortByAverageDuration, timingSeries } from "./answer-history.js";
import { normalizePricing, readUsage, estimateCost, summarizeUsage } from "./usage-metrics.js";
import { normalizeMeasurements, createMeasurement, appendMeasurement, measurementsFor } from "./measurement-store.js";
import { normalizeTestRounds, runRepeatedTests } from "./experiment-runner.js";
import { buildComparePrompt, buildConversationMessages } from "./cache-probe.js";
import { AUDIT_CHECKS, AUDIT_CONFIDENCE_LABELS, AUDIT_STATUS_LABELS, AUDIT_LEVEL_LABELS, AUDIT_VERIFICATION_LABELS, auditAdvice, auditGrade, auditRisks, createAuditExport, createAuditReport, estimateAuditRequests, normalizeAuditReport, sanitizeAuditCheck } from "./audit-view.js";
import { extractSvgOutput, renderSvgImage } from "./svg-output.js";

const KEYS = {
  benchmark: "apicheck.benchmark.v1",
  configs: "apicheck.compareConfigs.v1",
  selection: "apicheck.selectedConfigs.v1",
  results: "apicheck.compareResults.v1",
  history: "apicheck.answerHistory.v1",
  theme: "apicheck.theme",
  measurements: "apicheck.measurements.v1",
  experiment: "apicheck.lastExperiment.v1",
  lastAudit: "apicheck.lastAudit.v1",
  auditRanking: "apicheck.auditRanking.v1",
};
const $ = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  "modelsList", "addModel", "batchSettings", "startTest", "launchSummary", "workspaceStatus", "benchmarkPrompt",
  "testRows", "noResults", "resultsCount", "runCaption", "resultOverview", "exportTest", "clearTest", "emptyAddModel", "resultsSection",
  "historyHeading", "questionHeading", "questionCategory", "candyQuestion", "svgQuestion", "questionDescription", "questionRules", "referenceAnswer", "resultsRule", "svgResults",
  "modelDialog", "modelForm", "modelDialogHeading", "modelName", "modelBaseUrl", "modelApiKey", "modelId", "modelEffort", "modelTemperature", "modelProtocol",
  "modelFormError", "modelCatalog", "modelOptions", "modelLookupStatus", "loadModels", "revealKey", "saveModel", "configurationTools", "duplicateModel", "deleteModel",
  "advancedParameters", "importConfiguration", "importText", "importImage", "importStatus", "applyImport",
  "batchDialog", "batchForm", "batchDescription", "batchError", "batchModelEnabled", "batchModel", "batchEffortEnabled", "batchEffort",
  "batchTemperatureEnabled", "batchTemperature", "batchProtocolEnabled", "batchProtocol",
  "resultDialog", "resultDialogHeading", "resultDetailModel", "resultDetailMeta", "resultAnswer", "resultReasoning", "resultReasoningText", "resultDetailError", "copyAnswer", "retryDetail",
  "svgDetailDialog", "svgDetailHeading", "svgDetailModel", "svgDetailStatus", "svgDetailPreview", "svgDetailCode",
  "svgCompareToolbar", "svgCompareCount", "svgCompareButton", "svgCompareDialog", "svgComparePanels",
  "connection", "connectionText", "notification", "historyTip", "copyPrompt",
  "pricingParameters", "inputPrice", "cachedInputPrice", "outputPrice",
  "modePelican", "modeCandy", "modeAudit", "compareView", "auditView", "auditConfig", "auditStart", "auditEstimate", "auditStatus", "auditProgress", "auditGrade", "auditScore", "auditCoverage", "auditLevel", "auditDescription", "auditIdentity", "auditRisks", "auditAdvice", "auditMeta", "auditExport", "auditChecks",
].map((id) => [id, $(id)]));


import { openWorkspace, copyOutput } from "../magpie/platform.js";
import { mount, formatModelRow } from "../magpie/layout.js";
import { animateDisclosure } from "../magpie/disclosure.js";
import { gatewayReport, gatewayChecks, coverageNote } from "../magpie/audit.js";
import { arrangeResult, renderProviderMark, renderTargetSource, targetInfo, updateResultFields, mountResultDetail } from "../magpie/result-view.js";
import { keepWorkspacePosition } from "../magpie/workspace-scroll.js";
import { createRankings } from "../magpie/ranking-view.js";
import { createTasks, taskVerdict, taskSummary, taskExport, taskHistoryEntry } from "../magpie/prompts.js";
const platform = await openWorkspace(KEYS);
const rankings = createRankings({platform,node,icon,showToast});
const localStorage = platform.local;
const fetch = platform.request;
const BENCHMARKS = createTasks(localStorage);
const [CANDY_BENCHMARK, SVG_BENCHMARK] = BENCHMARKS;
const storage = {
  get(key, fallback = null) {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  },
  read(key, fallback = null) {
    try { return JSON.parse(this.get(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch {}
  },
};

let BENCHMARK = BENCHMARKS.find((item) => item.id === storage.read(KEYS.benchmark)) || CANDY_BENCHMARK;
let configs = normalizeSavedConfigs(storage.read(KEYS.configs, []));

function rememberedSelection() {
  const ids = storage.read(KEYS.selection);
  return limitSelectedIds(configs, Array.isArray(ids) ? ids : [], MAX_MODELS);
}
let selected = rememberedSelection();
let answerHistory = normalizeHistory(storage.read(KEYS.history), new Set(configs.map((config) => config.id)));
let results = [];
let resultsPrompt = BENCHMARK.prompt;
let measurements = normalizeMeasurements(storage.read(KEYS.measurements));
const savedExperimentId = storage.read(KEYS.experiment);
let latestExperimentId = typeof savedExperimentId === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(savedExperimentId) ? savedExperimentId : measurements.entries.at(-1)?.experimentId || null;
let experiment = null;
let editingId = null;
let detailId = null;
let svgDetailId = null;
let modelFetchController = null;
let ocrBusy = false;
let importGeneration = 0;
let saveTimer = null;
let clockTimer = null;
let toastTimer = null;
const activeRuns = createRunCoordinator();
const rowElements = new Map();
const dialogOpeners = new Map();
const historyCells = new WeakMap();
const freshHistory = new Map();
let historyTipAnchor = null;
let historyTipTimer = null;
let historyPointer = "mouse";
let auditRun = null;
let auditNotice = "";
let auditReport = normalizeAuditReport(storage.read(KEYS.lastAudit));

function isTesting() {
  return Boolean(experiment || activeRuns.hasActive());
}

function formatMoney(value) {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "$0.00";
  if (Math.abs(value) < 0.000001) return value < 0 ? "> −$0.000001" : "< $0.000001";
  const digits = Math.abs(value) < 0.01 ? 6 : 4;
  return `${value < 0 ? "−" : ""}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits })}`;
}

function formatCount(value) {
  return Number.isFinite(value) ? value.toLocaleString("en-US") : "—";
}

function formatPercent(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "—";
}

function recordMeasurement(result, config) {
  if (BENCHMARK.custom) return;
  const entry = createMeasurement(result, config, { prompt: resultsPrompt });
  if (!entry) return;
  measurements = appendMeasurement(measurements, entry);
  if (!storage.set(KEYS.measurements, measurements)) showToast("用量记录未能保存，请检查浏览器存储空间");
}

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#${name}`);
  svg.append(use);
  return svg;
}

function buttonIcon(name, label, onClick, className = "icon-button") {
  const button = node("button", className);
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.append(icon(name));
  button.addEventListener("click", onClick);
  return button;
}

function showToast(message, action = null) {
  clearTimeout(toastTimer);
  ui.notification.replaceChildren(node("span", "", message));
  if (action) {
    const button = node("button", "", action.label);
    button.type = "button";
    button.addEventListener("click", () => {
      ui.notification.hidePopover();
      action.run();
    }, { once: true });
    ui.notification.append(button);
  }
  if (!ui.notification.matches(":popover-open")) ui.notification.showPopover();
  toastTimer = setTimeout(() => {
    if (ui.notification.matches(":popover-open")) ui.notification.hidePopover();
  }, action ? 7000 : 3800);
}

function formError(element, message = "") {
  element.textContent = message;
  element.hidden = !message;
}

function openDialog(dialog, focus = null) {
  hideHistoryTip();
  if (!dialog.open) {
    dialogOpeners.set(dialog, document.activeElement);
    dialog.showModal();
  }
  if (focus) focus.focus();
}

function hostName(value) {
  try { return new URL(value).host; } catch { return "未设置地址"; }
}

function saveConfigs(next) {
  if (!storage.set(KEYS.configs, next)) throw new Error("浏览器无法保存配置，请检查存储权限或剩余空间");
  configs = next;
}

function saveSelection() {
  storage.set(KEYS.selection, [...selected]);
}

function saveResults() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const snapshot = createResultSnapshot({ prompt: resultsPrompt, results });
  if (snapshot) storage.set(KEYS.results, snapshot);
  else storage.remove(KEYS.results);
}

function queueResultSave() {
  if (saveTimer !== null) return;
  saveTimer = setTimeout(saveResults, 500);
}

function updateControls() {
  const running = isTesting();
  const chosen = configs.filter((config) => selected.has(config.id));
  ui.addModel.disabled = running;
  ui.batchSettings.disabled = !chosen.length;


  for (const { lookup } of rowElements.values()) lookup.disabled = running;
  ui.startTest.disabled = !running && !chosen.length;
  ui.startTest.dataset.stopping = String(running);
  ui.startTest.setAttribute("aria-label", running ? "停止测试" : "开始测试");
  ui.startTest.title = running ? "停止测试（Esc）" : "开始测试（⌘ / Ctrl + Enter）";
  ui.startTest.replaceChildren(icon(running ? "square" : "play"), node("span", "", running ? "停止测试" : "开始测试"));
  document.querySelector(".launch-bar").dataset.running = String(running);
  ui.launchSummary.textContent = running ? "测试进行中" : chosen.length ? chosen.length + " 个模型" : "等待选择模型";
  ui.workspaceStatus.textContent = running ? "测试进行中" : chosen.length ? "准备就绪" : configs.length ? "等待选择" : "等待配置";
  ui.workspaceStatus.closest(".workspace-tag").dataset.state = running ? "running" : chosen.length ? "ready" : "idle";
  ui.clearTest.disabled = running || !results.length;
  ui.exportTest.disabled = !visibleResults().some((result) => !result.pending) && (BENCHMARK.custom || !measurementsFor(measurements, chosen).length);
  ui.emptyAddModel.hidden = configs.length > 0;
  ui.resultsSection.setAttribute("aria-busy", String(running));
  ui.benchmarkPrompt.textContent = BENCHMARK.prompt;
  if (running && clockTimer === null) clockTimer = setInterval(updateElapsed, 1000);
  if (!running && clockTimer !== null) { clearInterval(clockTimer); clockTimer = null; }
}

function toggleSelection(id, checked) {
  if (checked && selected.size >= MAX_MODELS) {
    showToast(`最多同时选择 ${MAX_MODELS} 个模型`);
    const checkbox = rowForModel(id)?.querySelector("input");
    if (checkbox) checkbox.checked = false;
    return;
  }
  if (checked) selected.add(id);
  else if (selected.delete(id)) rememberDeselection(id);
  rowForModel(id)?.classList.toggle("is-selected", checked);
  saveSelection();
  renderResults();
}

function rowForModel(id) {
  return [...ui.modelsList.querySelectorAll("[data-config-id]")].find((row) => row.dataset.configId === id);
}

function renderModels() {
  const scrollTop = ui.modelsList.scrollTop;
  const focusedId = document.activeElement?.closest("[data-config-id]")?.dataset.configId;
  ui.modelsList.replaceChildren();
  if (!configs.length) {
    const empty = node("div", "sidebar-empty");
    empty.append(icon("layers"), node("strong", "", "未读取到网关模型"), node("p", "", "请检查供应商并刷新"));
    ui.modelsList.append(empty);
  }
  configs.forEach((config, index) => {
    const row = node("article", `model-choice${selected.has(config.id) ? " is-selected" : ""}`);
    row.dataset.configId = config.id;
    const label = node("label", "model-checkbox");
    const checkbox = node("input");
    checkbox.type = "checkbox";
    checkbox.id = `choose-model-${index}`;
    checkbox.checked = selected.has(config.id);
    checkbox.setAttribute("aria-label", `选择 ${config.name}`);
    checkbox.addEventListener("change", () => toggleSelection(config.id, checkbox.checked));
    label.append(checkbox);
    const information = node("label", "model-choice-info");
    information.htmlFor = checkbox.id;
    const effort = { default: "默认", none: "关闭", low: "低", medium: "中", high: "高", xhigh: "极高" }[config.reasoningEffort];
    const edit = buttonIcon("ellipsis", `编辑 ${config.name}`, () => editModel(config), "icon-button model-edit");
    row.append(label, information, edit);
    formatModelRow(row, config, effort, platform, node, icon);
    ui.modelsList.append(row);
  });
  ui.modelsList.scrollTop = scrollTop;
  if (focusedId) rowForModel(focusedId)?.querySelector("input")?.focus({ preventScroll: true });
  renderAuditConfigs();
  updateControls();
}

function verdictBadge(result) {

  const verdict = taskVerdict(result, BENCHMARK);
  if (BENCHMARK === SVG_BENCHMARK && verdict.state === "unscored" && extractSvgOutput(result.text)) {
    return document.createDocumentFragment();
  }
  const badge = node("span", "verdict");
  badge.dataset.state = verdict.state;
  const symbols = { correct: "circle-check", incorrect: "circle-x", error: "triangle-alert", empty: "circle-x", running: "loader-circle", pending: "clock-3", unscored: "circle-help", previous: "file-text" };
  const symbol = icon(symbols[verdict.state]);
  if (verdict.state === "running") {
    const spinner = node("span", "verdict-spinner");
    spinner.append(symbol);
    badge.append(spinner);
  } else badge.append(symbol);
  badge.append(node("span", "", verdict.label));
  return badge;
}

function recordHistory(result, config) {
  const entry = taskHistoryEntry(result, config, BENCHMARK);
  if (!entry) return;
  answerHistory = appendHistoryEntry(answerHistory, config.id, entry);
  freshHistory.set(config.id, entry.at);
  storage.set(KEYS.history, answerHistory);
}

function historyFor(id) {
  const config = configs.find((item) => item.id === id);
  const result = results.find((item) => item.id === id);
  return { config, entries: config ? entriesFor(answerHistory, config, { benchmark: BENCHMARK.historyId, cacheProbe: result?.cacheProbe === true, conversation: result?.conversation === true }) : [] };
}



function attemptLabel(state) {
  return BENCHMARK === SVG_BENCHMARK && state === "unscored" ? "已返回" : HISTORY_LABELS[state];
}
function attemptSummary(entries) {
  if (BENCHMARK !== SVG_BENCHMARK) return describeHistory(entries);
  const errors = entries.filter(entry => ["error","empty"].includes(entry.state)).length;
  return "最近 " + entries.length + " 次绘图" + (errors ? " · 未完成 " + errors : "");
}
function historyCell(entry, fresh = false) {
  const cell = node("span", `history-cell${fresh ? " is-fresh" : ""}`);
  cell.dataset.state = entry.state;
  historyCells.set(cell, entry);
  return cell;
}

// Newest first in the DOM; row-reverse keeps it on the right. Reserve one of five slots while running.
function renderHistory(elements, result) {
  const { config, entries } = historyFor(result.id);
  const running = Boolean(result.loading);
  const key = `${running}|${entries.length}|${entries.at(-1)?.at ?? 0}|${config?.model ?? ""}|${config?.reasoningEffort ?? ""}|${config?.baseUrl ?? ""}`;
  if (elements.historyKey === key) return;
  elements.historyKey = key;
  const strip = elements.history;
  if (historyTipAnchor && strip.contains(historyTipAnchor)) hideHistoryTip();
  const freshAt = freshHistory.get(result.id);
  freshHistory.delete(result.id);
  const cells = entries.slice(-(HISTORY_WINDOW - Number(running))).reverse().map((entry) => historyCell(entry, entry.at === freshAt));
  if (running) cells.unshift(historyCell({ state: "running" }));
  strip.replaceChildren(...cells);
  strip.hidden = !cells.length;
  strip.tabIndex = entries.length ? 0 : -1;
  strip.setAttribute("aria-label", entries.length ? `${BENCHMARK === SVG_BENCHMARK ? "绘图历史" : "答题历史"}，${attemptSummary(entries)}，最新一次${attemptLabel(entries.at(-1).state)}` : "本次测试进行中");
  renderAverageDuration(elements.average, entries);
}

// Table cell: average elapsed time plus a small trend line of recent answered attempts.
function renderAverageDuration(cell, entries) {
  const { points, average, max } = timingSeries(entries);
  if (!points.length) {
    cell.replaceChildren(node("span", "average-empty", "—"));
    cell.title = "暂无有效作答的耗时记录";
    return;
  }
  const width = 64;
  const height = 22;
  const ceiling = Math.max(1, max * 1.1);
  const x = (index) => points.length === 1 ? width / 2 : 2 + index * (width - 4) / (points.length - 1);
  const y = (ms) => height - 2 - ms / ceiling * (height - 4);
  const svg = svgNode("svg", { class: "average-sparkline", viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" });
  svg.append(svgNode("line", { class: "duration-average", x1: 0, x2: width, y1: y(average), y2: y(average) }));
  if (points.length > 1) svg.append(svgNode("polyline", { class: "duration-line", points: points.map((point, index) => `${x(index).toFixed(1)},${y(point.totalMs).toFixed(1)}`).join(" ") }));
  const last = points.at(-1);
  const dot = svgNode("circle", { class: "duration-dot", cx: x(points.length - 1), cy: y(last.totalMs), r: 2.4 });
  dot.dataset.state = last.state;
  svg.append(dot);
  cell.replaceChildren(node("span", "average-value", formatFirstTokenDelay(average)), svg);
  cell.title = `最近 ${points.length} 次有效作答平均 ${Math.round(average)} ms`;
}

function historyTipLines(entry, entries) {
  const head = node("div", "history-tip-head");
  const swatch = node("span", "history-swatch");
  swatch.dataset.state = entry.state;
  head.append(swatch, node("strong", "", entry.state === "running" ? "测试中" : attemptLabel(entry.state)));
  if (entry.answer && BENCHMARK !== SVG_BENCHMARK) head.append(node("span", entry.state === "unscored" ? "history-tip-text" : "history-tip-answer", entry.state === "unscored" ? `“${entry.answer}”` : `答案 ${entry.answer}`));
  const meta = entry.state === "running" ? "完成后会在这里记一格" : [formatHistoryTime(entry.at), entry.totalMs === null ? "" : `耗时 ${formatDuration(entry.totalMs)}`].filter(Boolean).join(" · ");
  const lines = [head, node("div", "history-tip-meta", meta)];
  if (entry.note) lines.push(node("div", "history-tip-note", modelIssue(entry.note)?.hint || entry.note));
  const chart = durationChart(entries, entry);
  if (chart) lines.push(chart);
  if (entries.length) lines.push(node("div", "history-tip-summary", attemptSummary(entries)));
  return lines;
}

function svgNode(tag, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

// Recent elapsed times for this exact model setup. The dashed line marks their average.
function durationChart(entries, activeEntry = null) {
  const { points, average, max } = timingSeries(entries);
  if (!points.length) return null;
  const width = 260;
  const height = 76;
  const pad = { top: 8, right: 7, bottom: 8, left: 7 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const ceiling = Math.max(1, max * 1.12);
  const x = (index) => pad.left + (points.length === 1 ? plotWidth / 2 : index * plotWidth / (points.length - 1));
  const y = (ms) => pad.top + plotHeight - ms / ceiling * plotHeight;
  const coordinates = points.map((point, index) => [x(index), y(point.totalMs)]);
  const svg = svgNode("svg", { class: "duration-chart", viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": `最近 ${points.length} 次用时，平均 ${formatDuration(average)}` });
  svg.append(
    svgNode("line", { class: "duration-grid", x1: pad.left, x2: width - pad.right, y1: height - pad.bottom, y2: height - pad.bottom }),
    svgNode("line", { class: "duration-average", x1: pad.left, x2: width - pad.right, y1: y(average), y2: y(average) }),
  );
  if (coordinates.length > 1) svg.append(svgNode("polyline", { class: "duration-line", points: coordinates.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(" ") }));
  points.forEach((point, index) => {
    const [cx, cy] = coordinates[index];
    const dot = svgNode("circle", { class: `duration-dot${point === activeEntry ? " is-active" : ""}`, cx, cy, r: point === activeEntry ? 4 : 2.5 });
    dot.dataset.state = point.state;
    svg.append(dot);
  });
  const wrapper = node("div", "duration-chart-wrap");
  const head = node("div", "duration-chart-head");
  head.append(node("span", "", `最近 ${points.length} 次用时`), node("span", "duration-average-label", `平均 ${formatDuration(average)}`));
  wrapper.append(head, svg);
  return wrapper;
}

function historySummaryLines(entries) {
  const latest = entries.at(-1);
  const lines = [
    node("div", "history-tip-head", BENCHMARK === SVG_BENCHMARK ? "绘图历史" : "答题历史"),
    node("div", "history-tip-meta", attemptSummary(entries)),
  ];
  const chart = durationChart(entries, latest);
  if (chart) lines.push(chart);
  lines.push(node("div", "history-tip-summary", `最新：${attemptLabel(latest.state)} · ${formatHistoryTime(latest.at)}`));
  return lines;
}

function showHistoryTip(anchor, lines) {
  clearTimeout(historyTipTimer);
  const tip = ui.historyTip;
  tip.replaceChildren(...lines);
  if (!tip.matches(":popover-open")) tip.showPopover();
  historyTipAnchor = anchor;
  const target = anchor.getBoundingClientRect();
  const box = tip.getBoundingClientRect();
  const margin = 8;
  const center = target.left + target.width / 2;
  const left = Math.min(Math.max(margin, center - box.width / 2), innerWidth - box.width - margin);
  const above = target.top - box.height - 10;
  const placement = above >= margin ? "top" : "bottom";
  tip.dataset.placement = placement;
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(placement === "top" ? above : target.bottom + 10)}px`;
  tip.style.setProperty("--tip-x", `${Math.round(center - left)}px`);
}

function showEntryTip(cell) {
  const entry = historyCells.get(cell);
  const id = cell.closest(".test-row")?.dataset.resultId;
  if (!entry || !id) return;
  showHistoryTip(cell, historyTipLines(entry, historyFor(id).entries));
}

function hideHistoryTip(delay = 0) {
  clearTimeout(historyTipTimer);
  const hide = () => {
    historyTipAnchor = null;
    if (ui.historyTip.matches(":popover-open")) ui.historyTip.hidePopover();
  };
  if (delay) historyTipTimer = setTimeout(hide, delay);
  else hide();
}

const svgCards = new Map();
const svgCompareIds = new Set();
const SVG_COMPARE_LIMIT = 2;


function createSvgCard(result) {
  const card = node("article", "svg-result-card");
  const heading = node("header", "svg-result-heading");
  const information = node("div", "svg-result-model");
  const name = node("strong", "", result.name);
  name.title = result.name;
  const modelId = node("span", "mono", result.model);
  const nameRow = node("div", "svg-result-name-row");
  nameRow.append(name, buttonIcon("rotate-ccw", `重新绘制 ${result.name}`, event => { void runTest(result.id, null, event.currentTarget); }, "svg-result-retry icon-button"));
  information.append(nameRow, rankings.drawingMeta(modelId));
  const providerIcon = node("span", "provider-icon");
  const selectForCompare = node("input");
  selectForCompare.type = "checkbox";
  selectForCompare.addEventListener("change", () => toggleSvgCompare(result.id, selectForCompare.checked));
  const selection = node("label", "svg-compare-choice");
  selection.append(selectForCompare);
  heading.append(selection, information, providerIcon);
  const preview = node("div", "svg-result-preview");
  const openDetail = node("button", "svg-result-open");
  openDetail.type = "button";
  openDetail.setAttribute("aria-label", `查看 ${result.name} 绘图详情`);
  openDetail.setAttribute("aria-haspopup", "dialog");
  openDetail.addEventListener("click", () => openSvgDetail(result.id));
  openDetail.append(preview);
  const note = node("div", "svg-result-note");
  const status = node("p");
  const copy = node("button", "link-button", "复制绘图题目");
  copy.type = "button";
  copy.addEventListener("click", () => { void copyText(SVG_BENCHMARK.prompt); });
  note.append(status, copy);
  card.append(heading, openDetail, note);
  ui.svgResults.append(card);
  svgCards.set(result.id, { element: card, name, modelId, providerIcon, preview, note, status, copy, openDetail, selectForCompare, retry: nameRow.lastElementChild });
}

function svgEmptyStatus(result, issue = modelIssue(result.error)) {
  if (result.pending) return "尚未运行";
  return issue?.label || (result.error || result.notice ? "绘图未完成" : "未返回 SVG");
}

function updateSvgCard(result, info) {
  const card = svgCards.get(result.id);
  if (!card) return;
  card.name.textContent = result.name;
  card.name.title = result.name;
  renderTargetSource(card.modelId, info);
  card.selectForCompare.setAttribute("aria-label", `选择 ${result.name}（${result.model}）的绘图进行对比`);
  renderProviderMark(card.providerIcon, info, platform, node, icon);
  card.canCompare = !result.loading && !result.pending;
  const issue = modelIssue(result.error);
  renderSvgImage(card.preview, result.text, {
    label: `${result.name} 绘制的鹈鹕骑自行车`, loading: result.loading, emptyStatus: svgEmptyStatus(result, issue), onImageError: syncSvgCompareSelection,
  });
  rankings.bindCard(card, result, configs.find(c => c.id === result.id));
  card.status.textContent = issue?.copyPrompt ? issue.hint : result.notice || result.error || "";
  card.copy.hidden = !issue?.copyPrompt;
  card.note.hidden = !card.status.textContent;
  card.openDetail.disabled = result.pending;
  card.retry.disabled = Boolean(experiment || result.loading) || !configs.some((config) => config.id === result.id);
  if (result.id === svgDetailId) refreshSvgDetail(result);
}

function isSvgComparable(id) {
  const card = svgCards.get(id);
  return Boolean(card?.canCompare && card.preview.firstElementChild?.localName === "img");
}

function syncSvgCompareSelection() {
  for (const id of svgCompareIds) {
    if (!isSvgComparable(id)) svgCompareIds.delete(id);
  }
  const count = svgCompareIds.size;
  const full = count === SVG_COMPARE_LIMIT;
  for (const [id, card] of svgCards) {
    const checked = svgCompareIds.has(id);
    const available = isSvgComparable(id);
    card.selectForCompare.checked = checked;
    card.selectForCompare.disabled = !available || (full && !checked);
    card.selectForCompare.parentElement.title = !available ? "暂无可对比的绘图" : full && !checked ? "最多选两张，请先取消一张" : "加入绘图对比";
    card.element.classList.toggle("is-compared", checked);
  }
  const status = count ? `已选 ${count} / ${SVG_COMPARE_LIMIT} 张` : "勾选两张绘图进行对比";
  if (ui.svgCompareCount.textContent !== status) ui.svgCompareCount.textContent = status;
  ui.svgCompareToolbar.hidden = !svgCards.size;
  ui.svgCompareButton.disabled = !full;
}

function toggleSvgCompare(id, checked) {
  if (!checked) svgCompareIds.delete(id);
  else if (isSvgComparable(id) && svgCompareIds.size < SVG_COMPARE_LIMIT) svgCompareIds.add(id);
  syncSvgCompareSelection();
}

function openSvgCompare() {
  syncSvgCompareSelection();
  if (ui.svgCompareButton.disabled) return;
  const pair = [...svgCompareIds].map((id) => results.find((result) => result.id === id));
  if (pair.some((result) => !result)) return;
  ui.svgComparePanels.replaceChildren(...pair.map((result) => {
    const panel = node("section", "svg-compare-panel");
    const model = node("div", "svg-result-model");
    const info = targetInfo(configs.find(c => c.id === result.id) || result, platform, result.model);
    const mark = node("span", "provider-icon");
    const subtitle = node("span");
    renderProviderMark(mark, info, platform, node, icon);
    renderTargetSource(subtitle, info);
    model.append(mark, node("strong", "", result.name), subtitle);
    const preview = node("div", "svg-detail-preview");
    renderSvgImage(preview, result.text, { label: `${result.name} 绘制的鹈鹕骑自行车` });
    panel.append(model, preview);
    return panel;
  }));
  openDialog(ui.svgCompareDialog);
  ui.svgComparePanels.scrollTop = 0;
}

function openSvgDetail(id) {
  if (!results.some((result) => result.id === id)) return;
  svgDetailId = id;
  openDrawing(svgCards.get(id)?.openDetail);
  refreshSvgDetail(results.find((result) => result.id === id));
}

function refreshSvgDetail(result = results.find((item) => item.id === svgDetailId)) {
  if (!ui.svgDetailDialog.open || !svgDetailId) return;
  if (!result || result.id !== svgDetailId) { ui.svgDetailDialog.close(); return; }
  const config = configs.find(c => c.id === result.id) || result;
  const since = activeRuns.startedAtFor(result.id);
  const elapsed = result.loading && since ? Date.now() - since : result.totalMs;
  updateDrawing(result, config, elapsed);
}

function createTestRow(result) {
  const row = node("article", "test-row");
  row.dataset.resultId = result.id;
  row.setAttribute("aria-label", `${result.name} 的测试结果`);
  const model = node("div", "row-model");
  const information = node("div", "row-model-info");
  const name = node("strong", "", result.name);
  const modelId = node("small", "", result.model);
  name.title = result.name;
  modelId.title = result.model;
  information.append(name, modelId);
  const providerIcon = node("span", "provider-icon");
  const history = node("div", "row-history");
  history.setAttribute("role", "img");
  history.hidden = true;
  model.append(providerIcon, information, history);
  const answer = node("div", "row-answer");
  const lookup = node("button", "link-button", "拉取模型");
  lookup.type = "button";
  lookup.addEventListener("click", () => {
    const config = configs.find((item) => item.id === result.id);
    if (!config || isTesting()) return;
    editModel(config);
    void fetchModels();
  });
  const verdict = node("div", "row-verdict");
  const duration = node("span", "row-duration");
  duration.dataset.mobileLabel = "耗时 ";
  const firstToken = node("span", "row-first-token");
  firstToken.dataset.mobileLabel = "首字延迟 ";
  const average = node("span", "row-average");
  average.dataset.mobileLabel = "平均 ";
  const tokens = node("span", "row-tokens");
  const cost = node("span", "row-cost");
  cost.dataset.mobileLabel = "花费 ";
  const actions = node("div", "row-actions");
  const detail = buttonIcon("arrow-up-right", `查看 ${result.name} 的完整回答`, () => openResult(result.id));
  const retry = buttonIcon("rotate-ccw", `重新测试 ${result.name}`, event => { void runTest(result.id, null, event.currentTarget); });
  actions.append(detail, retry);
  const fields = arrangeResult(node, { row, model, name, answer, verdict, duration, firstToken, average, tokens, history, cost, actions });
  rowElements.set(result.id, { ...fields, row, name, modelId, providerIcon, history, answer, lookup, verdict, duration, firstToken, average, tokens, cost, detail, retry });
  return row;
}

function updateRowDuration(elements, result) {
  const startedAt = activeRuns.startedAtFor(result.id);
  const milliseconds = result.loading && startedAt ? Date.now() - startedAt : result.totalMs;
  elements.duration.textContent = result.pending ? "—" : formatFirstTokenDelay(milliseconds);
  elements.duration.title = result.pending ? "尚未运行" : `${Math.round(milliseconds || 0)} ms`;
}

function updateRowAnswer(elements, result) {
  const svgTest = BENCHMARK === SVG_BENCHMARK;
  const answer = svgTest || BENCHMARK.custom ? null : normalizeAnswer(result.text);
  elements.hasText = Boolean(result.text);
  elements.hasDrawing = svgTest && Boolean(extractSvgOutput(result.text));
  if (result.text) {
    const value = svgTest ? (elements.hasDrawing ? "SVG 已生成" : result.loading ? "正在绘制…" : "无完整 SVG") : answer ?? result.text;
    const text = node("span", `answer-value${answer === null ? " is-text" : ""}`, value);
    text.title = result.text;
    elements.answer.replaceChildren(text);
  } else {
    const issue = modelIssue(result.error);
    const placeholder = node("span", "answer-placeholder", result.loading ? "等待回答…" : issue?.label || (result.error ? "请求失败" : result.pending ? "尚未运行" : "无答案"));
    placeholder.title = issue?.hint || result.error || "";
    elements.answer.replaceChildren(placeholder);

  }
}

function updateRowFirstToken(elements, result) {
  elements.firstTokenMs = result.firstTokenMs;
  elements.firstToken.textContent = result.loading && result.firstTokenMs === null ? "等待首字" : formatFirstTokenDelay(result.firstTokenMs);
  elements.firstToken.title = Number.isFinite(result.firstTokenMs) ? `最新请求答案首字延迟 ${Math.round(result.firstTokenMs)} ms` : result.loading ? "收到答案文本后显示" : result.pending ? "尚未运行" : "最新请求没有可用的首字延迟记录";
}

function updateTestRow(result) {
  const elements = rowElements.get(result.id);
  if (!elements) return;
  elements.name.textContent = result.name;
  const config = configs.find(c => c.id === result.id) || result;
  const info = targetInfo(config,platform,result.model);
  elements.name.title = result.name;
  renderTargetSource(elements.modelId, info);
  elements.paused.hidden = !info.paused;
  renderProviderMark(elements.providerIcon, info, platform, node, icon);
  updateRowAnswer(elements, result);
  // Keep the spinner mounted and let the clock advance the timer between state changes.
  if (!result.loading || elements.verdict.firstElementChild?.dataset.state !== "running") {
    elements.verdict.replaceChildren(verdictBadge(result));
    updateRowDuration(elements, result);
  }
  updateRowFirstToken(elements, result);
  const tokens = resultTokenCount(result.usage);
  const usage = readUsage(result.usage);
  const cacheFraction = usage.cachedInputTokens !== null && usage.inputTokens > 0 ? usage.cachedInputTokens / usage.inputTokens : null;
  elements.tokens.textContent = formatCount(tokens);
  elements.tokens.title = `输入 ${formatCount(usage.inputTokens)} / 输出 ${formatCount(usage.outputTokens)} / 缓存 ${formatCount(usage.cachedInputTokens)} Tokens`;
  if (usage.cachedInputTokens === null) elements.tokens.title += "；未收到有效缓存计数，不代表缓存为 0。长对话也不能强制上游报告。";
  elements.cost.textContent = formatMoney(result.cost?.usd);
  elements.cost.title = Number.isFinite(result.cost?.usd) ? result.cost.complete ? "按本次请求的计价快照估算（USD）" : "基准估算：缓存用量或价格未知，或未计 Claude 缓存写入加价" : usage.inputTokens === null || usage.outputTokens === null ? "API 未返回完整输入 / 输出用量，无法估算费用" : "未设置输入 / 输出单价：编辑模型 → 模型计价；设置后重新测试";
  elements.retry.disabled = Boolean(experiment || result.loading) || !configs.some((config) => config.id === result.id);
  elements.detail.disabled = Boolean(result.pending);
  renderHistory(elements, result);
  updateResultFields(elements,result,usage,cacheFraction,formatCount,formatPercent);
  updateSvgCard(result, info);
}

function visibleResults() {
  const byId = new Map(results.map((result) => [result.id, result]));
  // A checked model without a saved result still gets a row, so checking it shows up immediately.
  const shown = (experiment?.targets ?? configs.filter(config => selected.has(config.id) || byId.get(config.id)?.loading)).map((config) => byId.get(config.id) || {
    id: config.id, name: config.name, model: config.model, loading: false, pending: true, text: "", reasoningText: "", usage: {}, firstTokenMs: null, totalMs: 0,
  });
  return sortByAverageDuration(shown, (result) => timingSeries(historyFor(result.id).entries).average);
}

function updateOverview() {
  syncSvgCompareSelection();
  const shown = visibleResults();
  const summary = taskSummary(shown.filter(result => !result.pending), BENCHMARK);
  ui.resultsCount.textContent = String(shown.length);
  ui.runCaption.textContent = shown.length ? `${summary.completed} / ${shown.length} 完成` : "尚未运行";
  ui.resultOverview.hidden = shown.length < 2 || !summary.completed || BENCHMARK === SVG_BENCHMARK;
  const statistics = [["correct", "正确", summary.correct], ["incorrect", "错误", summary.incorrect], ["neutral", "未完成", summary.errors], ["neutral", "需核对", summary.unscored]];
  ui.resultOverview.replaceChildren(...statistics.filter(([tone,,count]) => count > 0 && BENCHMARK !== SVG_BENCHMARK && (!BENCHMARK.custom || tone === "neutral")).map(([tone, label, value]) => {
    const stat = node("span", "overview-stat");
    stat.dataset.tone = tone;
    stat.append(node("span", "", label), node("strong", "", String(value)));
    return stat;
  }));
  ui.historyHeading.hidden = !ui.testRows.querySelector(".history-cell:not([data-state=\"running\"])");

}

let paintedBenchmark;
function renderResults(retry) {
  keepWorkspacePosition(ui.testRows, () => {
    renderBatcher.clear();
    hideHistoryTip();
    if (paintedBenchmark !== BENCHMARK.id) {
      paintedBenchmark = BENCHMARK.id;
      rowElements.clear();
      svgCards.clear();
      ui.testRows.replaceChildren();
      ui.svgResults.replaceChildren();
    }
    ui.svgResults.hidden = BENCHMARK !== SVG_BENCHMARK;
    const shown = visibleResults();
    const ids = new Set(shown.map(result => result.id));
    for (const [id, fields] of rowElements) {
      if (ids.has(id)) continue;
      fields.row.remove();
      rowElements.delete(id);
      svgCards.get(id)?.element.remove();
      svgCards.delete(id);
    }
    // Keep the order already on screen as new durations arrive.
    for (const result of shown) {
      if (!rowElements.has(result.id)) ui.testRows.append(createTestRow(result));
      if (!ui.svgResults.hidden && !svgCards.has(result.id)) createSvgCard(result);
      updateTestRow(result);
    }
    refreshSvgDetail();
    ui.noResults.hidden = shown.length > 0;
    updateOverview();
    updateControls();
    refreshResultDetail();
  }, retry);
}

// Keep the card mounted between the first text, the first complete SVG and the final result.
function updateStreamingRow(result) {
  const elements = rowElements.get(result.id);
  if (!elements) return;
  const drawing = svgCards.has(result.id);
  const firstText = result.text && !elements.hasText;
  const firstDrawing = drawing && !elements.hasDrawing && extractSvgOutput(result.text);
  if (firstText || firstDrawing) {
    updateTestRow(result);
    return;
  }
  if (elements.firstTokenMs !== result.firstTokenMs) updateRowFirstToken(elements, result);
  if (result.text) {
    if (drawing) elements.answer.firstElementChild.title = result.text;
    else updateRowAnswer(elements, result);
  }
  if (result.id === svgDetailId) refreshSvgDetail(result);
}

const renderBatcher = createRenderBatcher(ids => keepWorkspacePosition(ui.testRows, () => {
  let completed = false;
  for (const id of ids) {
    const result = results.find((item) => item.id === id);
    if (!result) continue;
    if (result.loading) updateStreamingRow(result);
    else {
      updateTestRow(result);
      completed = true;
    }
  }
  if (completed) updateOverview();
  if (ids.includes(detailId)) refreshResultDetail();
}), { delay: 70 });

function updateElapsed() {
  keepWorkspacePosition(ui.testRows, () => {
  for (const result of results) {
    if (!result.loading) continue;
    const elements = rowElements.get(result.id);
    if (elements) updateRowDuration(elements, result);
    if (result.id === svgDetailId) refreshSvgDetail(result);
  }
  if (detailId) refreshResultDetail();
  });
}

function redactError(error, runConfigs = configs) {
  let message = String(error?.message || error || "未知错误");
  for (const config of runConfigs) if (config.apiKey) message = message.split(config.apiKey).join("[API Key]");
  return message.replace(/\bsk-[A-Za-z0-9._-]{8,}\b/g, "[API Key]").slice(0, 500);
}

function stopTests() {
  experiment?.controller.abort();
  experiment = null;
  const runs = activeRuns.stopAll();
  runs.forEach((run) => run.controller.abort());
  results = results.map((result) => result.loading ? settleInterruptedResult({
    ...result,
    totalMs: Math.max(result.totalMs || 0, Date.now() - (runs.find((run) => run.kind === "single" && run.targetId === result.id)?.startedAt || runs.find((run) => run.kind === "batch")?.startedAt || Date.now())),
  }, "测试已停止") : result);
  saveResults();
  renderResults();
  showToast("测试已停止，收到的回答已保留");
}

async function startExperiment() {
  if (isTesting()) { stopTests(); return; }
  if (ui.modelDialog.open || ui.batchDialog.open) return;
  const chosen = configs.filter((config) => selected.has(config.id));
  if (!chosen.length) { showToast("请先选择测试模型"); return; }
  if (chosen.some((config) => !config.model || config.apiKey.length < 8)) { showToast("请补齐所选模型的 API Key 和模型 ID"); return; }
  const session = { id: crypto.randomUUID(), controller: new AbortController(), targets: chosen };
  experiment = session;
  try {
    await runTest(null, session);
  } finally {
    if (experiment === session) {
      experiment = null;
      renderResults();
    }
  }
}

async function runTest(targetId = null, session = null, retry) {
  if (ui.modelDialog.open || ui.batchDialog.open) return;
  if (experiment && experiment !== session) return;
  if (!targetId && activeRuns.hasActive()) { stopTests(); return; }
  if (targetId && results.find((result) => result.id === targetId)?.loading) return;
  const runConfigs = session?.targets ?? configs.filter(config => targetId ? config.id === targetId : selected.has(config.id));
  if (!runConfigs.length) { showToast("请先选择测试模型"); return; }
  if (runConfigs.some((config) => !config.model || config.apiKey.length < 8)) { showToast("请补齐所选模型的 API Key 和模型 ID"); return; }
  const controller = new AbortController();
  const relayAbort = () => controller.abort();
  session?.controller.signal.addEventListener("abort", relayAbort, { once: true });
  if (session?.controller.signal.aborted) { session.controller.signal.removeEventListener("abort", relayAbort); return false; }
  const run = targetId ? activeRuns.startSingle(targetId, controller) : activeRuns.startBatch(controller);
  if (!run) { session?.controller.signal.removeEventListener("abort", relayAbort); return false; }
  const experimentId = session?.id || crypto.randomUUID();
  latestExperimentId = experimentId;
  storage.set(KEYS.experiment, experimentId);

  if (ui.notification.matches(":popover-open")) ui.notification.hidePopover();
  if (!targetId || resultsPrompt !== BENCHMARK.prompt) results = [];
  resultsPrompt = BENCHMARK.prompt;
  const replacements = runConfigs.map((config) => ({ id: config.id, name: config.name, model: config.model, loading: true, pending: false, text: "", reasoningText: "", usage: {}, firstTokenMs: null, totalMs: 0, pricing: normalizePricing(config.pricing), measurementId: crypto.randomUUID(), experimentId, round: 1 }));
  for (const result of replacements) {
    const index = results.findIndex((item) => item.id === result.id);
    if (index < 0) results.push(result);
    else results[index] = result;
  }
  saveResults();
  renderResults(retry);
  const ids = new Set(runConfigs.map((config) => config.id));
  let streamComplete = false;
  const failPending = (message) => {
    results = results.map((result) => ids.has(result.id) && activeRuns.acceptsResult(run, result.id) && result.loading ? settleInterruptedResult({ ...result, totalMs: Date.now() - run.startedAt }, message) : result);
  };
  try {
    const response = await fetch("/api/compare", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ benchmark: BENCHMARK.id, prompt: BENCHMARK.prompt, configs: runConfigs, retry: targetId ? true : undefined }),
      signal: controller.signal,
    });
    await readComparisonStream(response, (event) => {
      if (event.type === "start") platform.refreshRankings();
      const incoming = event.result;
      if (!incoming || !ids.has(incoming.id) || !activeRuns.acceptsResult(run, incoming.id)) return;
      const result = results.find((item) => item.id === incoming.id);
      if (!result || !result.loading) return;
      if (event.type === "timing") {
        if (Number.isFinite(incoming.firstTokenMs) && incoming.firstTokenMs >= 0 && result.firstTokenMs === null) {
          result.firstTokenMs = Math.round(incoming.firstTokenMs);
        }
      } else if (event.type === "delta") {
        result.text += typeof incoming.textDelta === "string" ? incoming.textDelta : "";
        result.reasoningText += typeof incoming.reasoningDelta === "string" ? incoming.reasoningDelta : "";
      } else if (event.type === "result") {
        result.loading = false;
        result.text = String(incoming.text || "");
        if (BENCHMARK === SVG_BENCHMARK && event.runId) result.measurementId = event.runId + ":" + runConfigs.findIndex(c => c.id === result.id);
        result.reasoningText = String(incoming.reasoningText || incoming.thinking || "");
        result.model = String(incoming.model || result.model);
        result.usage = incoming.usage && typeof incoming.usage === "object" ? incoming.usage : {};
        result.wire = typeof incoming.wire === "string" ? incoming.wire : null;
        if (Number.isFinite(incoming.firstTokenMs) && incoming.firstTokenMs >= 0) result.firstTokenMs = Math.round(incoming.firstTokenMs);
        result.totalMs = Number.isFinite(incoming.totalMs) ? Math.max(0, incoming.totalMs) : Date.now() - run.startedAt;
        if (incoming.error) result.error = redactError(incoming.error, runConfigs);
        if (incoming.notice) result.notice = redactError(incoming.notice, runConfigs);
        result.cost = estimateCost(result.usage, result.pricing);
        recordMeasurement(result, runConfigs.find((config) => config.id === result.id));
        // A returned result, including an upstream API error, counts as one attempt.
        // Manual stops and broken site streams never reach this branch, so they are not recorded.
        recordHistory(result, runConfigs.find((config) => config.id === result.id));
      }
      renderBatcher.queue(result.id);
      queueResultSave();
    }, { isActive: () => activeRuns.isActive(run), signal: controller.signal });
    streamComplete = true;
    if (activeRuns.isActive(run)) failPending("数据流结束，但模型未返回完整结果");
  } catch (error) {
    if (!activeRuns.isActive(run)) return;
    const message = redactError(error, runConfigs);
    failPending(message);
    showToast(message);
  } finally {
    platform.refreshTimeline();
    session?.controller.signal.removeEventListener("abort", relayAbort);
    if (activeRuns.isActive(run)) {
      activeRuns.finish(run);
      renderResults();
      saveResults();
    }
  }
  return streamComplete && !controller.signal.aborted && runConfigs.every((config) => {
    const result = results.find((item) => item.id === config.id);
    return result && !result.loading && !result.pending && !result.error && !result.notice;
  });
}

function updateProtocolFields() {
  ui.modelTemperature.max = ui.modelProtocol.value === "anthropic" ? "1" : "2";
}

function readModelForm() {
  const name = ui.modelName.value.trim();
  const model = ui.modelId.value.trim();
  const apiKey = ui.modelApiKey.value.trim();
  const url = new URL(ui.modelBaseUrl.value.trim());
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("API 地址必须为 HTTPS，且不能包含用户名或密码");
  if (url.search || url.hash) throw new Error("API Base URL 不能包含查询参数或片段");
  if (!name || !model || /[\r\n]/.test(name + model)) throw new Error("请填写有效的名称和模型 ID");
  if (apiKey.length < 8 || /[\r\n]/.test(apiKey)) throw new Error("请填写有效的 API Key");
  const temperature = ui.modelTemperature.value === "" ? null : Number(ui.modelTemperature.value);
  if (temperature !== null && (!Number.isFinite(temperature) || temperature < 0 || temperature > 2)) throw new Error("Temperature 必须介于 0 和 2 之间");
  if (ui.modelProtocol.value === "anthropic" && temperature > 1) throw new Error("Anthropic Temperature 必须介于 0 和 1 之间");
  const pricing = normalizePricing({ input: ui.inputPrice.value, cachedInput: ui.cachedInputPrice.value, output: ui.outputPrice.value });
  return { name, model, apiKey, baseUrl: url.toString().replace(/\/$/, ""), temperature, wire: ui.modelProtocol.value, reasoningEffort: ui.modelEffort.value, pricing };
}

function cancelModelLookup() {
  modelFetchController?.abort();
  modelFetchController = null;
  ui.loadModels.textContent = "拉取模型";
  ui.modelLookupStatus.textContent = "";
  ui.modelOptions.replaceChildren();
  ui.modelCatalog.hidden = true;
}

function editModel(config = null) {

  cancelModelLookup();
  importGeneration += 1;
  ui.modelForm.reset();
  editingId = config?.id || null;

  ui.modelName.value = config?.name || "";
  ui.modelBaseUrl.value = config?.baseUrl || "";
  ui.modelApiKey.value = config?.apiKey || "";
  ui.modelApiKey.type = "password";
  ui.revealKey.replaceChildren(icon("eye"));
  ui.revealKey.setAttribute("aria-label", "显示 API Key");
  ui.modelId.value = config?.model || "";
  ui.modelEffort.value = config?.reasoningEffort || "default";
  ui.modelTemperature.value = config?.temperature ?? "";
  ui.modelProtocol.value = config?.wire || "auto";
  updateProtocolFields();
  const pricing = normalizePricing(config?.pricing);
  ui.inputPrice.value = pricing.input ?? "";
  ui.cachedInputPrice.value = pricing.cachedInput ?? "";
  ui.outputPrice.value = pricing.output ?? "";
  ui.pricingParameters.open = Object.values(pricing).some((value) => value !== null);
  ui.advancedParameters.open = Boolean(config && (config.reasoningEffort !== "default" || config.wire !== "auto" || config.temperature !== null));
  ui.importConfiguration.open = false;
  ui.importStatus.textContent = "文本和截图只在本机解析";
  ui.configurationTools.hidden = !config;
  formError(ui.modelFormError);
  settings.edit(config);
}

function submitModel(event) {
  event.preventDefault();
  try {
    const values = readModelForm();
    const previous = configs.find((config) => config.id === editingId);
    const config = { ...values, id: editingId || crypto.randomUUID() };
    const next = previous ? configs.map((item) => item.id === config.id ? config : item) : [...configs, config];
    saveConfigs(next);
    const requestChanged = previous && ["baseUrl", "apiKey", "model", "reasoningEffort", "temperature", "wire"].some((field) => previous[field] !== config[field]);
    if (isTesting()) { renderModels(); ui.modelDialog.close(); showToast("设置将在下次测试生效"); return; }
    if (requestChanged) results = results.filter((result) => result.id !== config.id);
    else results = results.map((result) => result.id === config.id ? { ...result, name: config.name } : result);
    if (!previous && selected.size < MAX_MODELS) selected.add(config.id);
    saveSelection();
    saveResults();
    renderModels();
    renderResults();
    ui.modelDialog.close();
    showToast(requestChanged ? "配置已更新，旧结果已移除" : "配置已保存");
  } catch (error) { formError(ui.modelFormError, redactError(error)); }
}

function deleteConfiguration() {
  if (!editingId || isTesting()) return;
  const removed = configs.find((config) => config.id === editingId);
  if (!removed) return;
  const index = configs.indexOf(removed);
  const wasSelected = selected.has(removed.id);
  const previousResults = results.filter((result) => result.id === removed.id);
  try {
    saveConfigs(configs.filter((config) => config.id !== removed.id));
    selected.delete(removed.id);
    results = results.filter((result) => result.id !== removed.id);
    saveSelection();
    saveResults();
    renderModels();
    renderResults();
    ui.modelDialog.close();
    showToast("配置已删除", { label: "撤销", run() {
      if (isTesting() || configs.some((config) => config.id === removed.id)) return;
      try {
        const next = [...configs];
        next.splice(Math.min(index, next.length), 0, removed);
        saveConfigs(next);
        if (wasSelected && selected.size < MAX_MODELS) selected.add(removed.id);
        results.push(...previousResults);
        saveSelection(); saveResults(); renderModels(); renderResults();
      } catch (error) { showToast(redactError(error)); }
    } });
  } catch (error) { formError(ui.modelFormError, redactError(error)); }
}

async function fetchModels() {
  if (modelFetchController) { cancelModelLookup(); return; }
  cancelModelLookup();
  const baseUrl = ui.modelBaseUrl.value.trim();
  const apiKey = ui.modelApiKey.value.trim();
  if (!ui.modelBaseUrl.reportValidity() || !ui.modelApiKey.reportValidity()) return;
  try {
    if (new URL(baseUrl).protocol !== "https:") throw new Error("请使用 HTTPS 的 API 地址");
  } catch { ui.modelLookupStatus.textContent = "请先填写有效的 HTTPS API 地址"; return; }
  const controller = new AbortController();
  modelFetchController = controller;
  ui.loadModels.textContent = "停止读取";
  ui.modelLookupStatus.textContent = "正在读取可用模型…";
  try {
    const response = await fetch("/api/models", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ baseUrl, apiKey, wire: ui.modelProtocol.value }), signal: controller.signal });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    if (modelFetchController !== controller || !ui.modelDialog.open) return;
    const models = (Array.isArray(body.models) ? body.models : []).map((model) => typeof model === "string" ? model : model?.id).filter((model) => typeof model === "string");
    const current = ui.modelId.value.trim();
    const choices = [...new Set(models.filter(Boolean))];
    ui.modelOptions.replaceChildren(new Option("选择目录中的模型…", ""), ...choices.map((model) => new Option(model, model)));
    ui.modelOptions.value = choices.includes(current) ? current : "";
    ui.modelCatalog.hidden = !choices.length;
    const missing = current && !choices.includes(current) ? "当前 ID 不在返回的目录中。" : "";
    ui.modelLookupStatus.textContent = choices.length ? `${missing}共 ${choices.length} 个模型；是否可调用以实际测试为准。` : "上游没有返回模型目录，可按服务商说明手动填写 ID。";
    (choices.length ? ui.modelOptions : ui.modelId).focus();
  } catch (error) {
    if (modelFetchController === controller) ui.modelLookupStatus.textContent = controller.signal.aborted ? "已停止读取" : redactError(error, [{ apiKey }]);
  } finally {
    if (modelFetchController === controller) { modelFetchController = null; ui.loadModels.textContent = "拉取模型"; }
  }
}

function fillImportedFields(parsed) {
  const fields = { baseUrl: ui.modelBaseUrl, apiKey: ui.modelApiKey, model: ui.modelId, wire: ui.modelProtocol, reasoningEffort: ui.modelEffort };
  Object.entries(fields).forEach(([name, element]) => { if (parsed[name]) element.value = parsed[name]; });
  updateProtocolFields();
  if (parsed.wire || parsed.reasoningEffort) ui.advancedParameters.open = true;
  ui.importStatus.textContent = parsed.found ? `已填充 ${parsed.found} 个字段，请核对后保存` : "没有识别到配置，请核对粘贴内容";
  cancelModelLookup();
  if (parsed.baseUrl && !parsed.model) ui.modelLookupStatus.textContent = "导入配置未指定模型，请拉取或手动核对完整 ID。";
}



const batchFields = [
  ["batchModelEnabled", "batchModel", "model"],
  ["batchEffortEnabled", "batchEffort", "reasoningEffort"],
  ["batchTemperatureEnabled", "batchTemperature", "temperature"],
  ["batchProtocolEnabled", "batchProtocol", "wire"],
];

function openBatchSettings() {
  if (!selected.size) return;
  ui.batchForm.reset();
  batchFields.forEach(([, field]) => { ui[field].disabled = true; });
  formError(ui.batchError);
  settings.batch(selected.size);
}

function submitBatch(event) {
  event.preventDefault();
  const updates = {};
  batchFields.forEach(([enabled, field, name]) => {
    if (ui[enabled].checked) updates[name] = name === "temperature" ? ui[field].value === "" ? null : Number(ui[field].value) : ui[field].value.trim();
  });
  if (!Object.keys(updates).length) { formError(ui.batchError, "请至少勾选一个要修改的字段"); return; }
  if (Object.hasOwn(updates, "model") && (!updates.model || /[\r\n]/.test(updates.model))) { formError(ui.batchError, "请输入有效的模型 ID"); return; }
  try {
    const next = applyBatchConfigUpdates(configs, selected, updates);
    if (next.some((config) => selected.has(config.id) && config.wire === "anthropic" && config.temperature > 1)) throw new Error("Anthropic Temperature 不能超过 1，请同时调整温度或恢复默认");
    const changedIds = new Set(next.filter((config, index) => config !== configs[index]).map((config) => config.id));
    saveConfigs(next);
    if (isTesting()) { renderModels(); ui.batchDialog.close(); showToast("设置将在下次测试生效"); return; }
    results = results.filter((result) => !changedIds.has(result.id));
    saveResults(); renderModels(); renderResults();
    ui.batchDialog.close();
    showToast(changedIds.size ? `已更新 ${changedIds.size} 个配置，相关旧结果已移除` : "参数没有变化");
  } catch (error) { formError(ui.batchError, redactError(error)); }
}

function openResult(id) {
  detailId = id;
  ui.resultAnswer.dataset.source = "";
  ui.resultAnswer.svgRenderKey = null;
  ui.resultReasoning.open = false;
  openDialog(ui.resultDialog, ui.resultDialogHeading);
  ui.resultDialog.querySelector(".modal-content").scrollTop = 0;
  refreshResultDetail();
}

function updateDetailMetrics(result) {
  const startedAt = activeRuns.startedAtFor(result.id);
  const duration = formatDuration(result.loading && startedAt ? Date.now() - startedAt : result.totalMs);
  if (result.loading && ui.resultDetailMeta.dataset.running === result.measurementId) {
    ui.resultDetailMeta.querySelector(".mono").textContent = duration;
    return;
  }
  ui.resultDetailMeta.dataset.running = result.loading ? result.measurementId : "";
  const tokens = resultTokenCount(result.usage);
  ui.resultDetailMeta.replaceChildren(verdictBadge(result), node("span", "mono", duration), node("span", "", tokens === null ? "Token 用量未返回" : `${tokens.toLocaleString()} Tokens`));
  const usage = readUsage(result.usage);
  const metrics = node("span", "detail-usage", `输入 ${formatCount(usage.inputTokens)} · 输出 ${formatCount(usage.outputTokens)} · 缓存 ${formatCount(usage.cachedInputTokens)}`);
  ui.resultDetailMeta.append(metrics, node("span", "mono", `${formatMoney(result.cost?.usd)} USD`));
  if (Number.isFinite(result.cost?.usd) && !result.cost.complete) ui.resultDetailMeta.append(node("span", "", "基准估算 · 缓存信息不全或未计缓存写入加价"));
  if (usage.reasoningTokens !== null) ui.resultDetailMeta.append(node("span", "", `推理 ${formatCount(usage.reasoningTokens)} Tokens（已含在输出）`));
  if (result.cacheProbe) ui.resultDetailMeta.append(node("span", "", "长前缀缓存探测"));
  if (result.conversation) ui.resultDetailMeta.append(node("span", "", `长对话第 ${result.round || 1} 轮 · 后续轮次已见历史答案，不计独立答题成绩`));
}

function refreshResultDetail() {
  if (!ui.resultDialog.open || !detailId) return;
  const result = results.find((item) => item.id === detailId);
  if (!result) { ui.resultDialog.close(); return; }

  const config = configs.find(c => c.id === result.id) || result;
  const elapsed = result.loading ? Date.now() - (activeRuns.startedAtFor(result.id) || Date.now()) : result.totalMs;
  updateDetail(result,config,elapsed);
  const source = result.text || (result.loading ? "等待模型回答…" : result.error ? "模型没有返回答案" : "无答案");
  const svgTest = BENCHMARK === SVG_BENCHMARK;
  const emptyStatus = svgTest ? svgEmptyStatus(result) : "";
  const renderKey = `${result.loading ? "live" : "done"}:${emptyStatus}:${source}`;
  if (ui.resultAnswer.dataset.source !== renderKey) {
    ui.resultAnswer.dataset.source = renderKey;
    if (svgTest) {
      ui.resultAnswer.__apicheckMarkdownRender = null;
      ui.resultAnswer.classList.remove("markdown-pending");
      renderSvgImage(ui.resultAnswer, result.text, { label: `${result.name} 绘制的鹈鹕骑自行车`, loading: result.loading, emptyStatus });
      const code = node("details", "svg-source");
      code.append(node("summary", "", "查看 SVG 源码"), node("pre", "", result.text));
      animateDisclosure(code);
      ui.resultAnswer.append(code);
    } else if (result.loading) {
      ui.resultAnswer.__apicheckMarkdownRender = null;
      ui.resultAnswer.textContent = source;
      ui.resultAnswer.classList.add("markdown-pending");
    } else {
      const scroller = ui.resultAnswer.closest(".modal-content");
      const scrollTop = scroller.scrollTop;
      void renderMarkdownInto(ui.resultAnswer, source).then(() => {
        if (detailId === result.id) scroller.scrollTop = scrollTop;
      });
    }
  }
  const reasoning = result.reasoningText || result.thinking || "";
  ui.resultReasoning.hidden = !reasoning;
  ui.resultReasoningText.textContent = reasoning;
  formError(ui.resultDetailError, [modelIssue(result.error)?.hint, result.notice || result.error].filter(Boolean).join("\n"));
  ui.copyAnswer.disabled = !result.text;
  ui.retryDetail.disabled = Boolean(experiment || result.loading);
}

function copyText(value) { return copyOutput(value, showToast); }

function exportResults() {
  const shown = visibleResults().filter((result) => !result.pending);
  const records = BENCHMARK.custom ? [] : measurementsFor(measurements, configs.filter((config) => selected.has(config.id)));
  if (!shown.length && !records.length) return;
  const payload = taskExport(shown, BENCHMARK);
  payload.measurements = records;
  payload.usageSummary = summarizeUsage(shown);
  payload.cumulativeUsageSummary = summarizeUsage(records);
  payload.experimentId = latestExperimentId;
  payload.experimentUsageSummary = summarizeUsage(latestExperimentId ? records.filter((record) => record.experimentId === latestExperimentId) : shown);
  payload.costCurrency = "USD";
  payload.costBasis = "User-configured per-million-token price snapshots; estimates are not invoices.";
  return platform.exportFile("compare", payload, showToast);
}

function clearResults() {
  if (isTesting() || !results.length) return;
  const previous = results;
  const prompt = resultsPrompt;
  results = [];
  saveResults(); renderResults();
  showToast("结果已清除", { label: "撤销", run() {
    if (isTesting()) return;
    results = previous; resultsPrompt = prompt;
    saveResults(); renderResults();
  } });
}



async function checkHealth() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch("/api/health", { signal: controller.signal });
    if (!response.ok || !(await response.json()).ok) throw new Error("服务不可用");
    ui.connection.dataset.state = "ready";
    ui.connectionText.textContent = "服务在线";
  } catch {
    ui.connection.dataset.state = "error";
    ui.connectionText.textContent = "服务未连接";
  } finally { clearTimeout(timer); }
}

// Interface audit: one configuration, 14 sequential probes streamed from /api/audit.
const AUDIT_STATUS_ICONS = { pass: "circle-check", warn: "triangle-alert", fail: "circle-x", skip: "circle-minus", info: "info", running: "loader-circle", idle: "circle" };

function setMode(mode, { updateHash = true } = {}) {
  const next = mode === "audit" ? "audit" : "compare";
  document.body.dataset.mode = next;
  ui.compareView.hidden = next !== "compare";
  ui.auditView.hidden = next !== "audit";

  ui.modePelican.checked = next === "compare" && BENCHMARK === SVG_BENCHMARK;
  ui.modeCandy.checked = next === "compare" && BENCHMARK === CANDY_BENCHMARK;
  ui.modeAudit.checked = next === "audit";
  document.querySelectorAll("[data-mode-link]").forEach((link) => {
    if (link.dataset.modeLink === next) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const hash = next === "audit" ? "#audit" : "#compare";

}

function auditTarget() {
  return configs.find((config) => config.id === ui.auditConfig.value) || null;
}

function renderAuditConfigs() {
  const current = ui.auditConfig.value;
  const fallback = configs.find((config) => selected.has(config.id)) || configs[0];
  const chosen = configs.some((config) => config.id === current) ? current : fallback?.id || "";
  if (!configs.length) {
    const option = node("option", "", "Magpie 暂无模型");
    option.value = "";
    ui.auditConfig.replaceChildren(option);
  } else {
    ui.auditConfig.replaceChildren(...configs.map((config) => {
      const option = node("option", "", `${config.name} · ${config.model || "未设置模型"}`);
      option.value = config.id;
      return option;
    }));
  }
  ui.auditConfig.value = platform.auditChoice ?? chosen;
  updateAuditControls();
}

function updateAuditControls() {
  const running = Boolean(auditRun);
  const target = auditTarget();
  ui.auditConfig.disabled = running || !configs.length;
  ui.auditStart.disabled = !running && !target;
  ui.auditStart.dataset.stopping = String(running);
  const label = running ? "停止体检" : "开始体检";
  ui.auditStart.setAttribute("aria-label", label);
  ui.auditStart.title = running ? "停止体检（Esc）" : "开始体检（⌘ / Ctrl + Enter）";
  ui.auditStart.replaceChildren(icon(running ? "square" : "stethoscope"), node("span", "", label));
  const config = running ? auditRun.config : target;
  if (config) {
    const estimate = estimateAuditRequests(config.wire);
    const range = estimate.min === estimate.max ? String(estimate.min) : `${estimate.min}–${estimate.max}`;
    ui.auditEstimate.replaceChildren(
      node("span", "", "预计 "), node("strong", "", range), node("span", "", ` 次上游请求 · 含 1 次本机鉴权观测 · 经 Magpie 网关`),
    );
  } else ui.auditEstimate.textContent = "请先在 Magpie 中添加模型。";
  ui.auditExport.disabled = running || !auditReport;
}

function auditCheckCard(item, check, { running = false, fresh = false } = {}) {
  const status = check?.status || (running ? "running" : "idle");
  const card = node("article", fresh ? "check-card is-fresh" : "check-card");
  card.dataset.status = status;
  const iconBox = node("span", "check-icon");
  iconBox.append(icon(item.icon));
  const weight = check?.weight ?? item.weight;
  const head = node("div", "check-card-head");
  head.append(iconBox, node("h4", "check-title", check?.title || item.title), node("span", "check-weight mono", weight > 0 ? `${weight} 分` : "仅信息"));
  const badge = node("span", "check-status");
  badge.append(icon(AUDIT_STATUS_ICONS[status] || "circle"), node("span", "", AUDIT_STATUS_LABELS[status] || status));
  const evidence = check?.evidence || (running ? "正在等待上游响应…" : check?.description || item.description);
  card.append(head, badge, node("p", "check-evidence", evidence));
  if (check?.details?.length) {
    const list = node("ul", "check-details");
    list.append(...check.details.slice(0, 4).map((detail) => node("li", "", detail)));
    card.append(list);
  }
  if (check) {
    const tags = node("div", "check-tags");
    tags.append(
      node("span", "", AUDIT_VERIFICATION_LABELS[check.verification] || "未知"),
      node("span", "", `置信度 ${AUDIT_CONFIDENCE_LABELS[check.confidence] || "低"}`),
    );
    card.append(tags);
  }
  return card;
}

function renderAudit(freshId = null) {
  keepWorkspacePosition(ui.auditView, () => paintAudit(freshId));
}

function paintAudit(freshId) {
  const running = Boolean(auditRun);
  const report = running ? null : gatewayReport(auditReport);
  const checks = running ? auditRun.checks : report?.checks || [];
  const byId = new Map(checks.map((check) => [check.id, check]));
  const pending = running ? AUDIT_CHECKS.find((item) => !byId.has(item.id)) : null;
  gatewayChecks.forEach((item,index) => {
    const check = byId.get(item.id);
    const current = ui.auditChecks.children[index];
    const probing = pending?.id === item.id;
    if (current && current.check === check && current.probing === probing) return;
    const card = auditCheckCard(item,check,{running:probing,fresh:freshId === item.id});
    if (current) {
      current.className = card.className;
      current.dataset.status = card.dataset.status;
      current.replaceChildren(...card.children);
    } else ui.auditChecks.append(card);
    const mounted = current || card;
    mounted.check = check;
    mounted.probing = probing;
  });

  const done = running ? checks.length : report ? AUDIT_CHECKS.length : 0;
  ui.auditProgress.setAttribute("aria-valuenow", String(done));
  ui.auditProgress.style.setProperty("--progress", String(done / AUDIT_CHECKS.length));
  ui.auditProgress.dataset.state = running ? "running" : report ? (report.summary.level === "incomplete" ? "error" : "done") : "idle";

  const risks = report ? auditRisks(report) : [];
  if (running) {
    ui.auditGrade.querySelector("span").textContent = "…";
    ui.auditGrade.dataset.grade = "pending";
    ui.auditGrade.style.setProperty("--score", String(Math.round((done / AUDIT_CHECKS.length) * 100)));
    ui.auditScore.textContent = "—";
    ui.auditCoverage.textContent = `已完成 ${done} / ${AUDIT_CHECKS.length}`;
    ui.auditLevel.textContent = AUDIT_LEVEL_LABELS.running;
    ui.auditLevel.dataset.level = "running";
    ui.auditDescription.textContent = `正在检测 ${auditRun.config.name} · ${hostName(auditRun.config.baseUrl)}`;
    ui.auditIdentity.textContent = "身份未验证";
    ui.auditAdvice.textContent = "体检进行中，可随时按 Esc 或点击停止。";
    ui.auditMeta.textContent = `${auditRun.config.model} · 开始于 ${formatHistoryTime(auditRun.startedAt)}`;
  } else if (report) {
    const { summary, target } = report;
    const grade = auditGrade(summary);
    ui.auditGrade.querySelector("span").textContent = grade;
    ui.auditGrade.dataset.grade = grade;
    ui.auditGrade.style.setProperty("--score", String(summary.level === "incomplete" ? 0 : summary.overallScore));
    ui.auditScore.textContent = String(summary.overallScore);
    ui.auditCoverage.textContent = coverageNote(report, auditReport);
    ui.auditLevel.textContent = summary.label || AUDIT_LEVEL_LABELS[summary.level];
    ui.auditLevel.dataset.level = summary.level;
    ui.auditDescription.textContent = summary.description;
    ui.auditIdentity.textContent = summary.identityLabel;
    ui.auditAdvice.textContent = summary.level === "incomplete" ? "请在 Magpie 中核对供应商状态、模型和网关协议。" : auditAdvice(summary.level);
    ui.auditMeta.textContent = [target.model, target.wire || "协议未确定", formatHistoryTime(report.completedAt)].filter(Boolean).join(" · ");
  } else {
    ui.auditGrade.querySelector("span").textContent = "—";
    ui.auditGrade.dataset.grade = "—";
    ui.auditGrade.style.setProperty("--score", "0");
    ui.auditScore.textContent = "—";
    ui.auditCoverage.textContent = "评分覆盖 —";
    ui.auditLevel.textContent = AUDIT_LEVEL_LABELS.idle;
    ui.auditLevel.dataset.level = "idle";
    ui.auditDescription.textContent = "尚未运行体检。报告和检查依据保存在本机。";
    ui.auditIdentity.textContent = "身份未验证";
    ui.auditAdvice.textContent = auditAdvice("idle");
    ui.auditMeta.textContent = "暂无报告";
  }
  if (risks.length) {
    ui.auditRisks.replaceChildren(...risks.map((risk) => {
      const item = node("li", "risk-item");
      item.dataset.status = risk.status;
      item.append(node("strong", "", risk.title), node("span", "risk-points", risk.deducted > 0 ? `−${risk.deducted}` : AUDIT_STATUS_LABELS[risk.status] || ""));
      if (risk.reason) item.append(node("span", "risk-reason", risk.reason));
      return item;
    }));
  } else ui.auditRisks.replaceChildren(node("li", "risk-empty", running ? "等待体检完成…" : report ? "没有扣分项。" : "运行体检后显示扣分最多的项目。"));

  if (running) ui.auditStatus.textContent = pending ? `正在检测 ${done + 1} / ${AUDIT_CHECKS.length} · ${pending.title}` : "正在汇总报告…";
  else if (auditNotice) ui.auditStatus.textContent = auditNotice;
  else if (report) ui.auditStatus.textContent = `最近报告 · ${report.target.model} · ${formatHistoryTime(report.completedAt)}`;
  else ui.auditStatus.textContent = "选择配置后开始体检";
  updateAuditControls();
}


async function startAudit() {
  if (auditRun) { stopAudit(); return; }
  if ([...document.querySelectorAll("dialog")].some((dialog) => dialog.open)) return;
  const config = auditTarget();
  if (!config) { showToast("请先添加并选择一个模型配置"); return; }
  if (!config.model) { showToast("该配置缺少模型名称，请先编辑配置"); return; }
  if (!config.apiKey || config.apiKey.trim().length < 8) { showToast("该配置的 API Key 无效，请先编辑配置"); return; }
  const snap = { ...config };
  const run = { controller: new AbortController(), config: snap, checks: [], startedAt: Date.now() };
  auditRun = run;
  auditNotice = "";
  renderAudit();
  const redact = (value) => (value ? redactError(value, [snap]).split(snap.baseUrl).join(hostName(snap.baseUrl)) : "");
  try {
    const response = await fetch("/api/audit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: snap.id, baseUrl: snap.baseUrl, apiKey: snap.apiKey, model: snap.model, wire: snap.wire, reasoningEffort: snap.reasoningEffort }),
      signal: run.controller.signal,
    });
    await readComparisonStream(response, (event) => {
      if (event.type === "start") platform.refreshRankings();
      if (auditRun !== run) return;
      if (event.type === "check") {
        const check = sanitizeAuditCheck(event.check, redact);
        if (!check) return;
        run.checks = [...run.checks.filter((item) => item.id !== check.id), check];
        renderAudit(check.id);
      } else if (event.type === "complete") {
        const report = createAuditReport({ config: snap, summary: event.summary, checks: event.checks, wire: event.wire, completedAt: new Date().toISOString(), redact });
        if (!report) throw new Error("体检报告格式无效");
        auditReport = report;
        if (!storage.set(KEYS.lastAudit, report)) showToast("浏览器无法保存体检报告，请检查存储空间");
        showToast(report.summary.level === "incomplete" ? "体检未完成：连接失败" : `体检完成 · ${auditGrade(report.summary)} · ${report.summary.overallScore} 分`);
      }
    }, { isActive: () => auditRun === run, signal: run.controller.signal });
  } catch (error) {
    if (auditRun === run) {
      auditNotice = `体检中断：${redact(error?.message || String(error)) || "未知错误"}`;
      showToast(auditNotice);
    }
  } finally {
    platform.refreshTimeline();
    if (auditRun === run) auditRun = null;
    renderAudit();
  }
}

function stopAudit() {
  const run = auditRun;
  if (!run) return;
  auditRun = null;
  run.controller.abort();
  auditNotice = "体检已停止，未生成新报告";
  renderAudit();
  showToast(auditNotice);
}

function exportAudit() {
  if (!auditReport) return;
  return platform.exportFile("audit", createAuditExport(auditReport), showToast);
}

ui.addModel.addEventListener("click", () => editModel());
ui.emptyAddModel.addEventListener("click", () => editModel());
ui.modelForm.addEventListener("submit", submitModel);
ui.deleteModel.addEventListener("click", deleteConfiguration);
ui.duplicateModel.addEventListener("click", () => {
  if (isTesting()) return;
  editingId = null;
  ui.modelName.value = `${ui.modelName.value.slice(0, 74)} · 副本`;
  ui.modelDialogHeading.textContent = "复制模型配置";
  ui.configurationTools.hidden = true;
  formError(ui.modelFormError);
  ui.modelName.focus();
});
ui.revealKey.addEventListener("click", () => {
  const show = ui.modelApiKey.type === "password";
  ui.modelApiKey.type = show ? "text" : "password";
  ui.revealKey.replaceChildren(icon(show ? "eye-off" : "eye"));
  ui.revealKey.setAttribute("aria-label", show ? "隐藏 API Key" : "显示 API Key");
});
ui.loadModels.addEventListener("click", () => { void fetchModels(); });
ui.modelOptions.addEventListener("change", () => {
  if (ui.modelOptions.value) {
    ui.modelId.value = ui.modelOptions.value;
    ui.modelLookupStatus.textContent = "已填入模型 ID，保存后可重新测试。";
  }
});
ui.modelId.addEventListener("input", () => { ui.modelOptions.value = ui.modelId.value.trim(); });
ui.modelProtocol.addEventListener("change", () => { cancelModelLookup(); updateProtocolFields(); });
ui.modelBaseUrl.addEventListener("input", cancelModelLookup);
ui.modelApiKey.addEventListener("input", cancelModelLookup);
ui.batchSettings.addEventListener("click", openBatchSettings);
ui.batchForm.addEventListener("submit", submitBatch);
batchFields.forEach(([enabled, field]) => ui[enabled].addEventListener("change", () => { ui[field].disabled = !ui[enabled].checked; }));

ui.startTest.addEventListener("click", () => { void startExperiment(); });

function renderBenchmark() {
  const svgTest = BENCHMARK.id === SVG_BENCHMARK.id;

  ui.questionHeading.textContent = BENCHMARK.name;
  ui.questionCategory.textContent = svgTest ? "SVG 绘图" : "逻辑推理";
  ui.questionDescription.textContent = svgTest ? "用同一道绘图题比较各模型的造型、构图与 SVG 表达。完整图像将直接显示在结果区。" : "黑色袋子里有苹果味、桃子味和西瓜味糖果，每种分为圆形与五角星形，形状可以靠手感分辨。";
  ui.candyQuestion.hidden = svgTest;
  ui.svgQuestion.hidden = !svgTest;
  ui.questionRules.textContent = svgTest ? "不使用外部工具 / 仅返回完整 SVG" : "不使用外部工具 / 仅返回答案";
  ui.referenceAnswer.hidden = svgTest;
  ui.resultsRule.closest(".results-footnote").hidden = svgTest;
  ui.resultsRule.textContent = svgTest ? "" : BENCHMARK.custom ? "自定义提示词，请手动核对答案。" : "判定规则：回答正文包含 21 即正确；单题表现不代表综合能力。";
}


const benchmarkViews = new Map();
function switchBenchmark(next) {
  if (BENCHMARK === next || isTesting()) return;
  benchmarkViews.set(BENCHMARK.id, { results, latestExperimentId, configs: new Set(configs) });
  BENCHMARK = next;
  storage.set(KEYS.benchmark, next.id);
  const previous = benchmarkViews.get(next.id);
  // Keep only results whose model settings are still the ones used for the run.
  const unchanged = new Set(configs.filter(c => previous?.configs.has(c)).map(c => c.id));
  results = previous?.results.filter(r => unchanged.has(r.id)) || [];
  resultsPrompt = next.prompt;
  latestExperimentId = previous?.latestExperimentId || null;
  storage.set(KEYS.experiment, latestExperimentId);
  if (ui.notification.matches(":popover-open")) ui.notification.hidePopover();
  saveResults();
  renderBenchmark();
  renderResults();
}

ui.copyPrompt.addEventListener("click", () => { void copyText(BENCHMARK.prompt); });
ui.copyAnswer.addEventListener("click", () => { void copyText(results.find((result) => result.id === detailId)?.text || ""); });
ui.retryDetail.addEventListener("click", () => { if (detailId) void runTest(detailId); });
ui.exportTest.addEventListener("click", exportResults);
ui.clearTest.addEventListener("click", clearResults);
ui.svgCompareButton.addEventListener("click", openSvgCompare);

document.querySelectorAll("[data-close-dialog]:not([data-close-dialog=svgDetailDialog])").forEach((button) => button.addEventListener("click", () => $(button.dataset.closeDialog).close()));
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("close", () => {
    if (dialog === ui.modelDialog) { cancelModelLookup(); importGeneration += 1; ui.modelApiKey.value = ""; }
    if (dialog === ui.resultDialog) detailId = null;
    if (dialog === ui.svgDetailDialog) svgDetailId = null;
    if (dialog === ui.svgCompareDialog) ui.svgComparePanels.replaceChildren();
    const opener = dialogOpeners.get(dialog);
    if (opener?.isConnected && !opener.disabled) opener.focus({ preventScroll: true });
    dialogOpeners.delete(dialog);
  });
});
document.addEventListener("keydown", (event) => {
  if (event.isComposing || [...document.querySelectorAll("dialog")].some((dialog) => dialog.open)) return;
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && document.body?.dataset.mode !== "audit") { event.preventDefault(); void startExperiment(); }
  if (event.key === "Escape" && isTesting() && document.body?.dataset.mode !== "audit") { event.preventDefault(); stopTests(); }
  else if (event.key === "Escape" && historyTipAnchor) hideHistoryTip();
});
window.addEventListener("pagehide", saveResults);
document.addEventListener("keydown", (event) => {
  if (event.isComposing || document.body.dataset.mode !== "audit" || [...document.querySelectorAll("dialog")].some((dialog) => dialog.open)) return;
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void startAudit(); }
  else if (event.key === "Escape" && auditRun) { event.preventDefault(); stopAudit(); }
});

for (const radio of [ui.modePelican, ui.modeCandy, ui.modeAudit]) {
  radio.addEventListener("change", () => {
    if (!radio.checked) return;
    if (radio !== ui.modeAudit) switchBenchmark(radio === ui.modePelican ? SVG_BENCHMARK : CANDY_BENCHMARK);
    setMode(radio.value);
  });
}
document.querySelectorAll("[data-mode-link]").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  setMode(link.dataset.modeLink);
  $("workspace").scrollIntoView({ block: "start" });
}));
window.addEventListener("hashchange", () => {
  if (location.hash === "#audit" || location.hash === "#compare") setMode(location.hash.slice(1), { updateHash: false });
});
ui.auditStart.addEventListener("click", () => { void startAudit(); });
ui.auditExport.addEventListener("click", exportAudit);
ui.auditConfig.addEventListener("change", updateAuditControls);

// History squares: hover with a mouse, tap on touch screens, or focus the strip with the keyboard.
ui.testRows.addEventListener("pointerdown", (event) => { historyPointer = event.pointerType || "mouse"; });
ui.testRows.addEventListener("pointerover", (event) => {
  const cell = event.pointerType === "mouse" ? event.target.closest?.(".history-cell") : null;
  if (cell) showEntryTip(cell);
});
ui.testRows.addEventListener("pointerout", (event) => {
  if (event.pointerType !== "mouse" || !event.target.closest?.(".history-cell")) return;
  if (!event.relatedTarget?.closest?.(".history-cell")) hideHistoryTip(90);
});
ui.testRows.addEventListener("click", (event) => {
  const cell = event.target.closest?.(".history-cell");
  if (!cell) return;
  if (historyPointer !== "mouse" && historyTipAnchor === cell) hideHistoryTip();
  else showEntryTip(cell);
});
ui.testRows.addEventListener("focusin", (event) => {
  const strip = event.target.closest?.(".row-history");
  if (!strip?.matches(":focus-visible")) return;
  const { entries } = historyFor(strip.closest(".test-row")?.dataset.resultId);
  if (entries.length) showHistoryTip(strip, historySummaryLines(entries));
});
ui.testRows.addEventListener("focusout", (event) => {
  if (event.target.closest?.(".row-history") && historyTipAnchor === event.target) hideHistoryTip();
});
document.addEventListener("pointerdown", (event) => {
  if (historyTipAnchor && !event.target.closest?.(".history-cell")) hideHistoryTip();
}, { capture: true });
window.addEventListener("scroll", () => { if (historyTipAnchor) hideHistoryTip(); }, { capture: true, passive: true });
window.addEventListener("resize", () => { if (historyTipAnchor) hideHistoryTip(); });

const restored = restoreResultSnapshot(storage.read(KEYS.results), { allowedIds: new Set(configs.map((config) => config.id)) });
if (restored && restored.prompt === BENCHMARK.prompt) {
  results = restored.results;
  resultsPrompt = restored.prompt;

} else storage.remove(KEYS.results);
// First visit after history shipped: start each model's strip with its last saved result.
if (storage.get(KEYS.history) === null && !BENCHMARK.custom && restored?.prompt === BENCHMARK.prompt) {
  answerHistory = seedHistory(restored.results, configs, { at: restored.savedAt, prompt: restored.prompt });
  if (Object.keys(answerHistory.models).length) storage.set(KEYS.history, answerHistory);
}
renderBenchmark();

renderModels();
renderResults();
renderAudit();
setMode(location.hash === "#audit" ? "audit" : "compare", { updateHash: false });

async function refreshModels() {
  await platform.refresh();
  const previous = new Map(configs.map(c => [c.id, c]));
  configs = normalizeSavedConfigs(storage.read(KEYS.configs, [])).map(c => previous.get(c.id) || c);
  const available = new Set(configs.map(c => c.id));
  const removed = [...selected].filter(id => !available.has(id));
  selected = rememberedSelection();
  if (removed.length) saveSelection();
  const oldTarget = ui.auditConfig.value;
  renderModels();
  if (oldTarget && !available.has(oldTarget)) {
    ui.auditConfig.value = "";
    updateAuditControls();
  }
  return removed.length;
}
const updateDetail = mountResultDetail({ui,node,icon,platform,formatCount,formatMoney,verdictBadge});
const {openDrawing,updateDrawing,rememberDeselection,settings} = mount({
  ui, icon, node, platform, rankings, configs: () => configs, showToast, refresh: refreshModels,
  openDialog, copyText, toggleSelection, rowForModel,
  editor: {
    current: () => BENCHMARK,
    apply(text) {
      if (isTesting() || !BENCHMARK.setPrompt(text)) return;
      results = [];
      resultsPrompt = BENCHMARK.prompt;
      latestExperimentId = null;
      storage.set(KEYS.experiment, null);
      storage.set(KEYS.benchmark, BENCHMARK.id);
      saveResults();
      renderBenchmark();
      renderResults();
      showToast(BENCHMARK.custom ? "已保存自定义提示词" : "已恢复默认提示词");
    },
  },
  busy: () => isTesting() || Boolean(auditRun), activeAudit: () => auditRun?.config,
  selectedIds: () => selected,
});
