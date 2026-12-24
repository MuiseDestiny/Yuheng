import { fingerprintView } from "./fingerprint-view.js";
import { mountDivider } from "./sidebar-width.js";
import { mountTimeline } from "./timeline-view.js";
import { mountDrawingView } from "./drawing-view.js";
import { animateDisclosure } from "./disclosure.js";
import { mountSettings } from "./settings.js";
import { mountModelFilters } from "./model-filters.js";
import { cleanPrompt, maxPromptLength } from "./prompts.js";
import { SVG_BENCHMARK } from "../public/benchmark.js";

function providerMark(info, platform, node, icon) {
  const mark = node("span","provider-mark");
  mark.setAttribute("aria-hidden","true");
  const src = platform.icons.get(info?.provider);
  const fallback = () => mark.replaceChildren(icon(info?.routing ? "git-compare-arrows" : "server"));
  if (src?.startsWith("data:image/")) {
    const image = node("img");
    image.alt = "";
    image.draggable = false;
    image.addEventListener("error",fallback,{once:true});
    image.src = src;
    mark.append(image);
  } else fallback();
  return mark;
}

// Both scopes share these rows. Filtering must not change a target or its settings.
export function formatModelRow(row, config, effort, platform, node, icon) {
  const info = platform.directory.get(config.model);
  const account = platform.accounts.get(config.id);
  const model = config.name || config.model.slice(config.model.indexOf("/") + 1);
  const source = info?.source || info?.provider || "Magpie";
  const route = account?.label || (info?.routing ? "" : "自动分配");
  const state = account ? (account.enabled ? "已启用" : "已停用") : "";
  const thinking = config.reasoningEffort !== "default" && effort ? effort : "";
  const title = node("span", "selected-title");
  title.append(node("strong", "model-choice-name", model));
  if (thinking) title.append(node("small", "effort", thinking));
  if (account?.enabled === false) title.append(node("small", "paused", state));

  const details = node("small", "selected-meta");
  details.append(providerMark(info, platform, node, icon), node("span", "model-source", source));
  if (route) details.append(node("span", "route-separator", " · "), node("span", "model-route", route));

  const label = row.querySelector(".model-choice-info");
  label.replaceChildren(title, details);
  const identity = [model, thinking && "思考" + thinking, state, source, route].filter(Boolean).join(" · ");
  label.title = config.model + "\n" + identity;
  row.dataset.provider = info?.provider || "";
  row.dataset.model = config.model.slice(config.model.indexOf("/") + 1);
  row.dataset.account = account ? (account.enabled ? "enabled" : "disabled") : info?.routing ? "route" : "auto";
  row.dataset.search = [config.model, identity, account?.ref.slice(-6),
    account?.enabled === false ? "已暂停" : ""].join(" ").toLowerCase();
  if (info?.pinOnly) row.dataset.pinOnly = "true";
  if (!account && !info?.routing && info?.accounts.some(a => a.ref && a.enabled)) row.dataset.duplicateRoute = "true";
  row.classList.toggle("account-choice", Boolean(account));
  row.querySelector("input").setAttribute("aria-label", "选择 " + identity);
  const edit = row.querySelector(".model-edit");
  edit.title = "编辑 " + identity;
  edit.setAttribute("aria-label", edit.title);
}

function promptEditor({editor,ui,icon,node,openDialog}) {
  const find = selector => document.querySelector(selector);
  const dialog = find("#promptDialog"), input = find("#promptInput");
  const reset = find("#resetPrompt"), save = find("#savePrompt"), error = find("#promptError");
  const edit = node("button","subtle-button");
  edit.id = "editPrompt";
  edit.append(icon("pencil"),"编辑提示词");
  const actions = node("div","task-actions");
  actions.append(edit,ui.copyPrompt);
  const card = find(".question-card"), footer = node("div","task-footer");
  const details = node("details","task-info"), summary = node("summary");
  const label = node("span"), standard = node("div"), custom = node("pre","custom-prompt");
  summary.append(icon("chevron-right"),label);
  standard.append(find(".question-description"), ui.candyQuestion, ui.svgQuestion, find(".question-bottomline"), find(".prompt-disclosure"));
  details.append(summary,standard,custom);
  footer.append(details,actions);
  card.replaceChildren(footer);
  card.setAttribute("aria-label","测试题目");
  card.removeAttribute("aria-labelledby");

  function validate() {
    find("#promptLength").textContent = input.value.length.toLocaleString() + " / " + maxPromptLength.toLocaleString();
    reset.disabled = input.value === editor.current().original;
    error.hidden = true;
    try {
      cleanPrompt(input.value);
      save.disabled = false;
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
      save.disabled = true;
    }
    input.setAttribute("aria-invalid",String(save.disabled));
  }
  edit.addEventListener("click", () => {
    const task = editor.current();
    const art = task.id === SVG_BENCHMARK.id;
    find("#promptHeading").textContent = (art ? "鹈鹕测试" : "糖果测试") + " · 编辑提示词";
    find("#promptHelp").textContent = art ? "请在提示词中要求返回完整 SVG，以便预览绘图。" : "自定义题目需手动核对答案。恢复默认题目后重新启用自动判分。";
    input.value = task.prompt;
    validate();
    openDialog(dialog,input);
    input.setSelectionRange(0,0);
    input.scrollTop = 0;
  });
  input.addEventListener("input",validate);
  reset.addEventListener("click", () => {
    input.value = editor.current().original;
    validate();
    input.focus();
    input.setSelectionRange(0,0);
    input.scrollTop = 0;
  });
  save.addEventListener("click", () => {
    validate();
    if (save.disabled) return;
    editor.apply(input.value);
    dialog.close();
  });
  dialog.addEventListener("keydown",event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      save.click();
    }
  });
  return running => {
    const task = editor.current();
    edit.disabled = running;
    standard.hidden = task.custom;
    custom.hidden = !task.custom;
    label.textContent = task.custom ? "自定义提示词" : "查看题目";
    if (task.custom && custom.textContent !== task.prompt) custom.textContent = task.prompt;
  };
}

// Keep the models and toolbar outside the results' scrolling layer. This
// also isolates them from rubber-banding in the macOS plugin frame.
function mountPageScrollbar(workspace) {
  const root = document.createElement("div");
  root.className = "workspace-scroll";
  root.tabIndex = 0;
  root.setAttribute("role","region");
  root.setAttribute("aria-label","测试内容");
  workspace.before(root);
  root.append(workspace);
  const observer = new ResizeObserver(() => {
    if (!root.offsetWidth) return;
    const width = (root.offsetWidth - root.clientWidth) + "px";
    if (document.body.style.getPropertyValue("--page-bar") !== width) {
      document.body.style.setProperty("--page-bar",width);
    }
  });
  observer.observe(root);
  const events = new AbortController();
  let idle;
  function hide() {
    clearTimeout(idle);
    root.classList.remove("page-scrolling");
  }
  root.addEventListener("scroll", () => {
    root.classList.add("page-scrolling");
    clearTimeout(idle);
    idle = setTimeout(hide, 550);
  }, {passive:true, signal:events.signal});
  window.addEventListener("pagehide", event => {
    hide();
    if (!event.persisted) {
      observer.disconnect();
      events.abort();
    }
  }, {signal:events.signal});
}

function mountSelectionUndo({ sidebar, ui, node, icon, selectedIds, toggleSelection, rowForModel }) {
  const notice = node("div","selection-undo");
  const message = node("span");
  message.setAttribute("role","status");
  const undo = node("button");
  undo.type = "button";
  undo.append(icon("undo-2"),"撤销");
  notice.hidden = true;
  notice.append(message,undo);
  sidebar.append(notice);

  // Remember target IDs, not model names: two accounts may serve the same model.
  let pending = [], timer;
  function dismiss() {
    clearTimeout(timer);
    pending = [];
    notice.hidden = true;
  }
  function resume() {
    clearTimeout(timer);
    if (!notice.hidden && !notice.matches(":hover, :focus-within")) {
      timer = setTimeout(dismiss,6000);
    }
  }
  function sync() {
    if (!pending.length) return;
    if (ui.modeAudit.checked) return dismiss();
    pending = pending.filter(id => !selectedIds().has(id) && rowForModel(id));
    if (!pending.length) return dismiss();
    const count = "已取消 " + pending.length + " 项";
    if (message.textContent !== count) message.textContent = count;
    const label = rowForModel(pending.at(-1))?.querySelector("input")?.getAttribute("aria-label");
    undo.title = label ? "恢复" + label : "恢复上次取消的选择";
    notice.hidden = false;
  }
  function rememberDeselection(id) {
    pending.push(id);
    sync();
    resume();
  }
  undo.addEventListener("click",()=>{
    sync();
    const id = pending.at(-1);
    if (!id) return;
    const focused = document.activeElement === undo;
    toggleSelection(id,true);
    queueMicrotask(()=>{
      sync();
      if (focused && notice.hidden) {
        const row = rowForModel(id);
        const input = row && !row.hidden && row.querySelector("input");
        (input || sidebar.querySelector(".model-search")).focus({preventScroll:true});
      }
      resume();
    });
  });
  notice.addEventListener("pointerenter",()=>clearTimeout(timer));
  notice.addEventListener("pointerleave",resume);
  notice.addEventListener("focusin",()=>clearTimeout(timer));
  notice.addEventListener("focusout",()=>queueMicrotask(resume));
  window.addEventListener("pagehide",dismiss);
  return {sync,rememberDeselection};
}

// This module consumes the same DOM and actions as the web workbench.
export function mount({ ui, icon, node, platform, configs, showToast, refresh, busy, selectedIds, activeAudit, editor, openDialog, renderProviderIcon, copyText, toggleSelection, rowForModel }) {
  const find = selector => document.querySelector(selector);
  const top = find(".plugin-bar");
  const sidebar = find(".sidebar");
  const workspace = find("#workspace");
  mountPageScrollbar(workspace);
  mountDivider(sidebar, platform.local);
  const modeSwitch = find(".mode-switch");
  top.prepend(modeSwitch);
  const actions = find(".plugin-actions");
  actions.append(find(".launch-bar"), ui.startTest, ui.auditStart);
  const reload = document.getElementById("refresh");
  const fingerprint = fingerprintView({ui, icon, node, platform, configs, selectedIds, showToast, update, renderProviderIcon});
  const modes = [...modeSwitch.querySelectorAll('input[name="mode"]')];
  const indicator = node("span", "mode-indicator");
  indicator.setAttribute("aria-hidden","true");
  modeSwitch.append(indicator);
  const auditLabel = node("strong","audit-target");
  find(".audit-config").replaceWith(auditLabel);
  reload.append(icon("rotate-ccw"));
  let refreshing = false;
  reload.addEventListener("click", async () => {
    if (refreshing || busy() || fingerprint.busy()) return;
    refreshing = true;
    reload.setAttribute("aria-busy","true");
    update();
    try {
      const removed = await refresh();
      showToast(removed ? "已更新，" + removed + " 个已选目标不再可用" : "模型列表已更新");
    } catch (error) { showToast("刷新失败 · " + error.message); }
    finally {
      refreshing = false;
      reload.removeAttribute("aria-busy");
      update();
    }
  });
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "搜索来源、模型或账号";
  search.setAttribute("aria-label", search.placeholder);
  search.className = "model-search";
  search.title = "可搜索来源、模型、账号，或输入“停用”“自动分配”查看隐藏项";
  find(".sidebar-heading").after(search);
  const scope = node("div", "model-scope");
  scope.setAttribute("role", "group");
  scope.setAttribute("aria-label", "显示模型");
  const all = node("button");
  const allCount = node("span","all-count");
  all.append(node("span","","全部")," ",allCount);
  const pickedOnly = node("button");
  const pickedCount = node("span","picked-count");
  pickedOnly.append(node("span","","已选")," ",pickedCount);
  const scopeIndicator = node("span","scope-indicator");
  scopeIndicator.setAttribute("aria-hidden","true");
  scope.append(scopeIndicator,all,pickedOnly);
  const tools = node("div","model-tools");
  const filters = mountModelFilters({node,icon,sidebar,list:ui.modelsList,onChange:resetScroll});
  tools.append(ui.batchSettings, filters.button, reload);
  find(".sidebar-heading").append(tools, scope);
  let selectedOnly = false;
  let allScrollTop = 0;
  for (const button of [all, pickedOnly]) {
    button.type = "button";
    button.setAttribute("aria-controls", "modelsList");
    button.addEventListener("click", () => {
      if (selectedOnly === (button === pickedOnly)) return;
      if (!selectedOnly) allScrollTop = ui.modelsList.scrollTop;
      selectedOnly = button === pickedOnly;
      scope.classList.toggle("show-picked",selectedOnly);
      filter();
      ui.modelsList.scrollTop = selectedOnly ? 0 : allScrollTop;
    });
  }
  const missing = document.createElement("p");
  missing.className = "missing";
  missing.setAttribute("role","status");
  ui.modelsList.after(missing);
  const selectionUndo = mountSelectionUndo({sidebar,ui,node,icon,selectedIds,toggleSelection,rowForModel});
  function filter() {
    const term = search.value.trim().toLowerCase();
    const words = term.split(/\s+/);
    let total = 0, available = 0;
    all.setAttribute("aria-pressed", String(!selectedOnly));
    pickedOnly.setAttribute("aria-pressed", String(selectedOnly));
    const picked = ui.modelsList.querySelectorAll(".model-choice.is-selected").length;
    pickedCount.textContent = String(picked);
    let visiblePicked = 0;
    for (const row of ui.modelsList.querySelectorAll(".model-choice")) {
      const selected = row.classList.contains("is-selected");
      const matches = filters.matches(row,Boolean(term)) && words.every(word => row.dataset.search.includes(word));
      if (matches) available++;
      if (matches && selected) visiblePicked++;
      row.hidden = !matches || (selectedOnly && !selected);
      if (!row.hidden) total++;
    }
    allCount.textContent = String(available);
    filters.update(total,picked-visiblePicked);
    missing.hidden = Boolean(total) || (!term && !selectedOnly && !filters.active);
    if (!missing.hidden) missing.textContent = selectedOnly && !picked ? "暂无已选模型，请在「全部」中勾选。" : "没有匹配的模型";
  }
  function update() {
    const audit = ui.modeAudit.checked;
    const fixed = fingerprint.busy() || ui.auditStart.dataset.stopping === "true";
    reload.disabled = refreshing || busy() || fingerprint.busy();
    for (const radio of [ui.modePelican, ui.modeCandy]) {
      radio.disabled = fixed || (busy() && !radio.checked);
    }
    ui.modeAudit.disabled = ui.startTest.dataset.stopping === "true" || fingerprint.busy();
    fingerprint.radio.disabled = busy();
    // WebKit can keep stale :has(:checked) styling on a radio's parent.
    for (const [index, input] of modes.entries()) {
      input.closest(".mode-option").classList.toggle("is-current", input.checked);
      if (input.checked && indicator.style.getPropertyValue("--mode-index") !== String(index)) {
        indicator.classList.toggle("no-motion", !document.hasFocus());
        indicator.style.setProperty("--mode-index", String(index));
      }
    }
    const running = busy() || fingerprint.busy();
    updatePrompt(running);
    sidebar.dataset.running = String(running);
    ui.batchSettings.hidden = audit;
    if (audit) {
      const target = activeAudit() || configs().find(c => c.id === ui.auditConfig.value);
      auditLabel.textContent = target ? platform.targetLabel(target) : "请选择体检目标";
    }
    for (const row of ui.modelsList.querySelectorAll(".model-choice")) {
      const input = row.querySelector("input");
      const id = row.dataset.configId;
      const checked = audit ? ui.auditConfig.value === id : selectedIds().has(id);
      if (input.type !== (audit ? "radio" : "checkbox")) {
        input.type = audit ? "radio" : "checkbox";
        input.name = audit ? "auditTarget" : "";
      }
      input.checked = checked;
      row.classList.toggle("is-selected",checked);
    }
    fingerprint.render();
    filter();
    selectionUndo.sync();
  }
  function resetScroll() {
    allScrollTop = 0;
    ui.modelsList.scrollTop = 0;
    filter();
  }
  search.addEventListener("input",resetScroll);
  new MutationObserver(()=>{filters.sync(); update();}).observe(ui.modelsList, { childList: true });
  new MutationObserver(update).observe(ui.startTest, { attributes: true, attributeFilter: ["data-stopping"] });
  new MutationObserver(update).observe(ui.auditStart, { attributes: true, attributeFilter: ["data-stopping"] });
  ui.batchSettings.classList.replace("sidebar-secondary", "icon-button");
  ui.batchSettings.replaceChildren(icon("settings-2"));
  ui.batchSettings.title = "批量设置";
  ui.batchSettings.setAttribute("aria-label", "批量设置");
  const settings = mountSettings({ui, node, icon, platform, openDialog, renderProviderIcon, copyText});
  ui.modelsList.addEventListener("change",event => {
    if (!ui.modeAudit.checked || !event.target.matches('input[type="radio"]')) return;
    event.stopPropagation();
    ui.auditConfig.value = event.target.closest(".model-choice").dataset.configId;
    platform.rememberAuditChoice(ui.auditConfig.value);
    ui.auditConfig.dispatchEvent(new Event("change"));
    update();
  },true);
  ui.modePelican.addEventListener("change",update);
  ui.modeCandy.addEventListener("change",update);
  ui.modeAudit.addEventListener("change", () => {
    if (platform.auditChoice) ui.auditConfig.value = platform.auditChoice;
    else if (selectedIds().size === 1) ui.auditConfig.value = [...selectedIds()][0];
    else if (!selectedIds().has(ui.auditConfig.value) && selectedIds().size) ui.auditConfig.value = [...selectedIds()][0];
    else if (!selectedIds().size && ui.auditConfig.value.startsWith("acct-")) {
      ui.auditConfig.value = configs().find(c=>!c.id.startsWith("acct-"))?.id || "";
    }
    ui.auditConfig.dispatchEvent(new Event("change"));
    update();
  });
  find(".audit-intro p").textContent = "评估模型经 Magpie 的接口表现。按适用项折算为百分制，本机网关鉴权单列，不计分。";
  find(".audit-score-label").textContent = "接口评分";
  const updatePrompt = promptEditor({editor,ui,icon,node,openDialog});
  for (const section of document.querySelectorAll(".task-info, .prompt-disclosure, .form-disclosure, .reasoning-disclosure")) {
    animateDisclosure(section);
  }
  ui.runCaption.after(ui.resultOverview);
  ui.noResults.querySelector("h3").textContent = "选择要对比的模型";
  ui.noResults.querySelector("p").textContent = "最多同时测试 8 个模型，在这里查看答案、耗时和用量。";
  ui.emptyAddModel.remove();
  const {drawingPreview,openDrawing,updateDrawing} = mountDrawingView({ui,node,icon,openDialog,platform,renderProviderIcon,copyText});
  mountTimeline(workspace, { platform, node, icon, drawingPreview });
  update();
  document.body.classList.add("ready");
  document.getElementById("loading").remove();
  return {openDrawing,updateDrawing,rememberDeselection:selectionUndo.rememberDeselection,settings};
}
