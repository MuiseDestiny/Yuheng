import { extractSvgOutput, renderSvgImage } from "../public/svg-output.js";
import { formatFirstTokenDelay } from "../public/duration.js";
import { targetInfo } from "./result-view.js";

// The workbench and archived drawings share one native dialog. Never insert
// model-provided markup into the document or look up a past run by selection.
export function mountDrawingView({ ui, node, icon, openDialog, platform, renderProviderIcon, copyText }) {
  const dialog = ui.svgDetailDialog;
  const stage = ui.svgDetailPreview;
  const toolbar = node("div","drawing-zoom");
  toolbar.setAttribute("role","group");
  toolbar.setAttribute("aria-label","绘图缩放");
  const levels = [100,125,150,200,300,400];
  let level = -1, drag = null;
  const button = (text,label,action) => {
    const control = node("button","subtle-button",text);
    control.type = "button";
    control.title = label;
    control.setAttribute("aria-label",label);
    control.addEventListener("click",action);
    return control;
  };
  const smaller = button("−","缩小",()=>zoom(level-1));
  const reset = button("100%","适应窗口",()=>zoom(0));
  const larger = button("+","放大",()=>zoom(level+1));
  toolbar.append(smaller,reset,larger);
  const header = dialog.querySelector(".modal-heading");
  const close = header.querySelector("[data-close-dialog]");
  const brand = node("span","provider-icon");
  const identity = node("div","drawing-identity");
  identity.append(ui.svgDetailHeading,ui.svgDetailModel);
  const tabs = node("div","drawing-tabs");
  tabs.setAttribute("role","group");
  tabs.setAttribute("aria-label","绘图视图");
  const showImage = button("预览","预览",()=>selectSource(false));
  const showCode = button("源码","查看 SVG 源码",()=>selectSource(true));
  showImage.prepend(icon("eye"));
  showCode.prepend(icon("braces"));
  tabs.append(showImage,showCode);
  header.replaceChildren(brand,identity,tabs,close);

  const source = ui.svgDetailCode;
  source.tabIndex = 0;
  source.setAttribute("aria-label","SVG 源码");
  const content = dialog.querySelector(".modal-content");
  const wait = node("div","drawing-wait");
  const glyph = node("span","drawing-glyph");
  glyph.append(icon("pencil"));
  const waitTitle = node("strong");
  const waitNote = node("span");
  wait.append(glyph,waitTitle,waitNote);
  const canvas = node("div","drawing-canvas");
  canvas.append(stage,wait,source);
  const footer = node("footer","drawing-footer");
  const stats = node("div","drawing-stats");
  const state = node("span","drawing-state");
  const count = node("span");
  const elapsed = node("span");
  stats.append(state,count,elapsed);
  const copy = button("复制源码","复制 SVG 源码",()=>void copyText(source.textContent));
  copy.prepend(icon("copy"));
  footer.append(stats,toolbar,copy);
  content.replaceChildren(ui.svgDetailStatus,canvas,footer);
  stage.tabIndex = 0;
  stage.setAttribute("aria-label","绘图预览，双击放大或还原，放大后可拖动");
  let reading = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let opener, transition, zoomMotion;

  function moveDialog(closing) {
    if (reduced.matches || !dialog.animate) {
      if (closing) dialog.close();
      return;
    }
    dialog.classList.toggle("closing",closing);
    if (transition) {
      transition.reverse();
      return;
    }
    // Measure again when closing: the window or the original card may have moved.
    const frame = dialog.getBoundingClientRect();
    const origin = opener?.getBoundingClientRect();
    let transform = "scale(.94)";
    if (origin?.width && origin.height && origin.bottom > 0 && origin.top < innerHeight) {
      const x = origin.left + origin.width/2 - frame.left - frame.width/2;
      const y = origin.top + origin.height/2 - frame.top - frame.height/2;
      const scale = Math.min(origin.width/frame.width,origin.height/frame.height,.95);
      transform = `translate(${x}px,${y}px) scale(${scale})`;
    }
    const small = {transform,opacity:0};
    const full = {transform:"none",opacity:1};
    transition = dialog.animate(closing ? [full,small] : [small,full], {
      duration:closing ? 170 : 230, easing:closing ? "ease-in" : "cubic-bezier(.2,.75,.25,1)", fill:"both",
    });
    transition.onfinish = () => {
      transition.cancel();
      transition = null;
      if (dialog.classList.contains("closing")) dialog.close();
    };
  }
  function openDrawing(trigger) {
    opener = trigger;
    opener?.focus({preventScroll:true});
    openDialog(dialog,showImage);
    moveDialog(false);
  }
  function dismiss(event) {
    event.preventDefault();
    if (!dialog.classList.contains("closing")) moveDialog(true);
  }
  close.addEventListener("click",dismiss);
  dialog.addEventListener("cancel",dismiss);

  function selectSource(value) {
    reading = value;
    tabs.classList.toggle("reading-source",reading);
    showCode.setAttribute("aria-pressed",String(reading));
    showImage.setAttribute("aria-pressed",String(!reading));
    stage.hidden = reading;
    source.hidden = !reading;
    wait.hidden = reading || dialog.dataset.state !== "loading" || Boolean(stage.querySelector("img"));
    toolbar.hidden = reading || !stage.querySelector("img");
    copy.hidden = !reading;
  }
  selectSource(false);

  function updateDrawing(result,config,milliseconds,at) {
    const info = targetInfo(config,platform,result.model);
    const text = result.text || "";
    const loading = Boolean(result.loading);
    const problem = result.notice || result.error || "";
    const complete = extractSvgOutput(text);
    const note = ui.svgDetailStatus;
    ui.svgDetailHeading.textContent = result.name;
    ui.svgDetailHeading.title = info.title;
    const parts = [info.subtitle, (at ? result.paused : info.paused) && "已停用", at && new Date(at).toLocaleString("zh-CN",{hour12:false})];
    ui.svgDetailModel.textContent = parts.filter(Boolean).join(" · ");
    ui.svgDetailModel.title = ui.svgDetailModel.textContent;
    if (info.family) renderProviderIcon(brand,info.family);
    else if (brand.dataset.provider !== "drawing") {
      brand.dataset.provider = "drawing";
      brand.removeAttribute("aria-label");
      brand.removeAttribute("role");
      brand.title = "";
      brand.replaceChildren(icon("pencil"));
    }
    note.textContent = problem;
    note.hidden = !problem;
    if (source.textContent !== text) {
      const follow = reading && source.scrollHeight - source.scrollTop - source.clientHeight <= 8;
      source.textContent = text;
      if (follow) source.scrollTop = source.scrollHeight;
    }
    copy.disabled = !text;
    count.textContent = (loading ? "已接收 " : "") + text.length.toLocaleString("zh-CN") + " 字符";
    elapsed.hidden = !Number.isFinite(milliseconds);
    elapsed.textContent = elapsed.hidden ? "" : "耗时 " + formatFirstTokenDelay(milliseconds);
    const waiting = !text && !result.reasoningText;
    waitTitle.textContent = waiting ? "等待模型响应" : text ? "正在绘制 SVG" : "模型正在思考";
    waitNote.textContent = text ? "接收完成后自动显示，可切换到源码查看进度" : "收到完整 SVG 后会自动显示";
    function syncStage() {
      const rendered = Boolean(stage.querySelector("img"));
      dialog.dataset.state = loading ? "loading" : problem || !rendered ? "error" : "done";
      state.textContent = loading ? "绘制中" : problem ? "未完成" : rendered ? "已生成" : complete ? "无法预览" : "无完整 SVG";
      selectSource(reading);
    }
    renderSvgImage(stage,text,{
      label:result.name + " 的绘图",loading,
      emptyStatus:problem ? "未收到完整 SVG" : "模型没有返回 SVG",
      onImageError:syncStage,
    });
    syncStage();
  }

  function zoom(next) {
    next = Math.max(0,Math.min(next,levels.length-1));
    if (level === next) return;
    const image = stage.querySelector("img");
    const before = image && !reading && !transition && !reduced.matches && image.animate
      ? image.getBoundingClientRect() : null;
    zoomMotion?.cancel();
    const x = (stage.scrollLeft + stage.clientWidth / 2) / (stage.scrollWidth || 1);
    const y = (stage.scrollTop + stage.clientHeight / 2) / (stage.scrollHeight || 1);
    level = next;
    reset.textContent = levels[level] + "%";
    smaller.disabled = level === 0;
    larger.disabled = level === levels.length-1;
    stage.classList.toggle("zoomed",level > 0);
    stage.style.setProperty("--drawing-size",reset.textContent);
    stage.scrollLeft = level ? x * stage.scrollWidth - stage.clientWidth / 2 : 0;
    stage.scrollTop = level ? y * stage.scrollHeight - stage.clientHeight / 2 : 0;
    // Set the real scroll range immediately. Animate only the visual difference
    // from the previous frame, including when another zoom is still in flight.
    if (before?.width) {
      const after = image.getBoundingClientRect();
      const transform = `translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width})`;
      zoomMotion = image.animate([{transform},{transform:"none"}],{
        duration:180, easing:"cubic-bezier(.2,.75,.25,1)",
      });
    }
  }
  zoom(0);
  dialog.addEventListener("keydown",event=>{
    if (reading || event.altKey || event.metaKey || event.ctrlKey || !stage.querySelector("img")) return;
    if (!["+","=","-","0"].includes(event.key)) return;
    event.preventDefault();
    zoom(event.key === "0" ? 0 : level + (event.key === "-" ? -1 : 1));
  });
  stage.addEventListener("dblclick",()=>{ if (stage.querySelector("img")) zoom(level ? 0 : 3); });
  stage.addEventListener("dragstart",event=>event.preventDefault());
  stage.addEventListener("pointerdown",event=>{
    if (!level || !event.isPrimary || event.button !== 0 || event.target.tagName !== "IMG") return;
    stage.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId,x:event.clientX + stage.scrollLeft,y:event.clientY + stage.scrollTop};
  });
  stage.addEventListener("pointermove",event=>{
    if (drag?.id !== event.pointerId) return;
    stage.scrollLeft = drag.x - event.clientX;
    stage.scrollTop = drag.y - event.clientY;
  });
  stage.addEventListener("lostpointercapture",()=>{ drag=null; });
  dialog.addEventListener("close",()=>{
    transition?.cancel();
    zoomMotion?.cancel();
    transition = zoomMotion = opener = null;
    dialog.classList.remove("closing");
    drag = null;
    content.scrollTop = source.scrollTop = 0;
    stage.replaceChildren();
    zoom(0);
    stage.svgRenderKey = null;
    source.textContent = "";
    delete dialog.dataset.state;
    selectSource(false);
  });

  function drawingPreview(text, label, at, item) {
    const preview = node("button","tl-art");
    preview.type = "button";
    preview.setAttribute("aria-label","放大查看 " + label + " 的 SVG");
    preview.setAttribute("aria-haspopup","dialog");
    const image = node("span","tl-image");
    const cue = node("span","tl-enlarge","放大查看");
    cue.append(icon("arrow-up-right"));
    preview.append(image,cue);
    function unavailable() {
      preview.disabled = true;
      preview.removeAttribute("aria-haspopup");
      preview.removeAttribute("aria-label");
      cue.remove();
    }
    renderSvgImage(image,text,{label:label + " 的 SVG",onImageError:unavailable});
    if (!image.querySelector("img")) {
      unavailable();
      if (!text.includes("</svg")) image.textContent = "未收到完整 SVG，无法预览。";
      return preview;
    }
    preview.addEventListener("click",()=>{
      const name = item.model.slice(item.model.indexOf("/")+1);
      updateDrawing({...item,text,name,notice:item.note},{id:item.account || "",model:item.model,name},item.totalMs,at);
      openDrawing(preview);
    });
    return preview;
  }
  return {drawingPreview,openDrawing,updateDrawing};
}
