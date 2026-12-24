export const widthKey = "apicheck.sidebarWidth.v1";
const minimum = 192;
const maximum = 480;
const resultSpace = 400;

export function readWidth(value) {
  const width = Number(value);
  return Number.isInteger(width) && width >= minimum && width <= maximum ? width : null;
}

export function mountDivider(sidebar, local) {
  const bench = sidebar.parentElement;
  const divider = document.createElement("div");
  divider.className = "sidebar-divider";
  divider.tabIndex = 0;
  sidebar.id = "modelSidebar";
  divider.setAttribute("role", "separator");
  divider.setAttribute("aria-orientation", "vertical");
  divider.setAttribute("aria-controls", sidebar.id);
  divider.setAttribute("aria-label", "调整模型栏宽度");
  divider.setAttribute("aria-valuemin", String(minimum));
  divider.title = "左右拖动或按方向键调整宽度，双击或按 Enter 恢复默认";
  sidebar.after(divider);

  let preferred = readWidth(local.getItem(widthKey));
  let limit = maximum, automatic, width, drag;
  function draw(value) {
    width = Math.max(minimum, Math.min(limit, Math.round(value)));
    bench.style.setProperty("--models-width", width + "px");
    divider.setAttribute("aria-valuenow", String(width));
    divider.setAttribute("aria-valuetext", width + " 像素");
  }
  function save(value) {
    draw(value ?? automatic);
    preferred = value === null ? null : width;
    if (preferred === null) local.removeItem(widthKey);
    else local.setItem(widthKey, String(width));
  }
  function finish(commit) {
    if (!drag) return;
    const { id, start } = drag;
    drag = null;
    bench.classList.remove("resizing");
    if (divider.hasPointerCapture(id)) divider.releasePointerCapture(id);
    if (commit && width !== start) save(width);
    else draw(preferred ?? automatic);
  }
  function resize() {
    if (!divider.offsetWidth) { finish(false); return; }
    const available = bench.clientWidth;
    limit = Math.max(minimum, Math.min(maximum, available - divider.offsetWidth - resultSpace));
    automatic = Math.max(208, Math.min(280, available * 0.27));
    divider.setAttribute("aria-valuemax", String(limit));
    // A smaller window must not overwrite the user's preferred width.
    draw(drag ? width : preferred ?? automatic);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(bench);
  divider.addEventListener("pointerdown", event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    resize();
    divider.focus({preventScroll:true});
    divider.setPointerCapture(event.pointerId);
    drag = { id:event.pointerId, x:event.clientX, start:width };
    bench.classList.add("resizing");
  });
  divider.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    // A WebKit host may omit pointerup when the mouse leaves the frame.
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      finish(true);
      return;
    }
    draw(drag.start + event.clientX - drag.x);
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    divider.addEventListener(type, event => {
      if (event.pointerId === drag?.id) finish(type === "pointerup");
    });
  }
  divider.addEventListener("dblclick", () => save(null));
  divider.addEventListener("keydown", event => {
    if (drag || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 32 : 8;
    const keys = { ArrowLeft:width-step, ArrowRight:width+step, Home:minimum, End:limit, Enter:null };
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    save(keys[event.key]);
  });

  // Escape during a drag cancels only the drag, even during a live test.
  const events = new AbortController();
  const { signal } = events;
  document.addEventListener("keydown", event => {
    if (drag && event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      finish(false);
    }
  }, {capture:true,signal});
  window.addEventListener("blur", () => finish(false), {signal});
  window.addEventListener("pagehide", event => {
    finish(false);
    if (!event.persisted) {
      observer.disconnect();
      events.abort();
    }
  }, {signal});
}
