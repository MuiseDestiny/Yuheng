let panel, message, anchor, pinned, leaveTimer;

function close() {
  clearTimeout(leaveTimer);
  anchor?.setAttribute("aria-expanded","false");
  anchor = null;
  pinned = false;
  panel.hidePopover();
  observer.disconnect();
}

const observer = new MutationObserver(() => {
  if (anchor && !anchor.getClientRects().length) close();
});

function leave() {
  clearTimeout(leaveTimer);
  if (!pinned) leaveTimer = setTimeout(close,160);
}

function open(button, detail) {
  clearTimeout(leaveTimer);
  if (anchor === button) return;
  if (anchor) close();
  anchor = button;
  button.setAttribute("aria-expanded","true");
  message.textContent = detail;
  const rect = button.getBoundingClientRect();
  const below = innerHeight - rect.bottom - 8;
  const above = rect.top - 8;
  panel.style.maxHeight = Math.max(below,above) + "px";
  panel.showPopover();
  panel.scrollTop = 0;
  const {width,height} = panel.getBoundingClientRect();
  panel.style.left = Math.max(8,Math.min(rect.left,innerWidth-width-8)) + "px";
  panel.style.top = (below >= height || below >= above ? rect.bottom : rect.top-height) + "px";
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
}

function mount(node) {
  panel = node("section","error-popover");
  panel.id = "testErrorDetails";
  panel.setAttribute("popover","manual");
  panel.setAttribute("aria-label","错误详情");
  message = node("div","error-popover-message");
  panel.append(node("strong","","错误详情"),message);
  document.body.append(panel);
  panel.addEventListener("pointerenter",() => clearTimeout(leaveTimer));
  panel.addEventListener("pointerleave",leave);
  window.addEventListener("pointerdown",event => {
    if (anchor && !anchor.contains(event.target) && !panel.contains(event.target)) close();
  },true);
  window.addEventListener("keydown",event => {
    if (event.key === "Escape" && anchor) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  },true);
  window.addEventListener("scroll",event => {
    if (anchor && !panel.contains(event.target)) close();
  },{capture:true,passive:true});
  window.addEventListener("resize",() => { if (anchor) close(); });
}

export function errorTrigger(node, className, label, detail) {
  if (!panel) mount(node);
  const button = node("button","error-trigger " + className,label);
  button.type = "button";
  button.setAttribute("aria-controls",panel.id);
  button.setAttribute("aria-expanded","false");
  button.setAttribute("aria-label",label + "，查看错误详情");
  button.addEventListener("pointerenter",event => {
    if (event.pointerType === "mouse" && !pinned) open(button,detail);
  });
  button.addEventListener("pointerleave",() => { if (anchor === button) leave(); });
  button.addEventListener("focus",() => { if (button.matches(":focus-visible")) open(button,detail); });
  button.addEventListener("blur",() => { if (anchor === button) close(); });
  button.addEventListener("click",() => {
    if (anchor === button && pinned) close();
    else {
      open(button,detail);
      pinned = true;
    }
  });
  return button;
}
