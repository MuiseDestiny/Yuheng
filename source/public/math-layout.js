export function fitMathDisplays(container) {
  if (!container?.querySelectorAll) return;
  container.querySelectorAll(".math-display").forEach((display) => {
    const scroller = display.querySelector?.(":scope > .math-scroll") || display;
    scroller.style.minHeight = "";
    scroller.style.paddingTop = "";
    scroller.style.paddingBottom = "";
    const scrollerRect = scroller.getBoundingClientRect?.() || {};
    const computed = scroller.ownerDocument?.defaultView?.getComputedStyle?.(scroller);
    const basePaddingTop = Number.parseFloat(computed?.paddingTop || "0") || 0;
    const basePaddingBottom = Number.parseFloat(computed?.paddingBottom || "0") || 0;

    // KaTeX positions limits and accents outside the outer line box. Measure
    // the positive-height painted descendants, while ignoring its baseline
    // struts and zero-size vlist markers, so those parts stay inside the scroll
    // area instead of being clipped by overflow-y.
    const katexHtml = scroller.querySelector?.(
      ":scope > .katex-display > .katex > .katex-html, .katex-html",
    ) || null;
    let formulaTop = null;
    let formulaBottom = null;
    if (katexHtml?.getBoundingClientRect) {
      const elements = [katexHtml, ...(katexHtml.querySelectorAll?.("*") || [])];
      elements.forEach((element) => {
        if (element.matches?.(".strut, .pstrut, .vlist-s") || element.closest?.("svg")) return;
        const rect = element.getBoundingClientRect?.();
        if (!rect || !Number.isFinite(rect.top) || !Number.isFinite(rect.bottom) || rect.height <= 0) return;
        const style = element.ownerDocument?.defaultView?.getComputedStyle?.(element);
        if (style?.display === "none" || style?.visibility === "hidden" || style?.opacity === "0") return;
        formulaTop = formulaTop === null ? rect.top : Math.min(formulaTop, rect.top);
        formulaBottom = formulaBottom === null ? rect.bottom : Math.max(formulaBottom, rect.bottom);
      });
    }
    const topOverflow = formulaTop === null || !Number.isFinite(scrollerRect.top)
      ? 0
      : Math.max(0, scrollerRect.top - formulaTop);
    const visualBottom = formulaBottom === null || !Number.isFinite(scrollerRect.bottom)
      ? 0
      : Math.max(0, formulaBottom - scrollerRect.bottom);
    const scrollOverflow = Math.max(0, (scroller.scrollHeight || 0) - (scroller.clientHeight || 0));
    const bottomOverflow = Math.max(scrollOverflow, visualBottom);

    // Keep this fallback for lightweight DOM implementations and old cached
    // markup that has no measurable KaTeX HTML box; real pages use the branch above.
    if (formulaTop === null && display.querySelectorAll) {
      const descendants = display.querySelectorAll(".katex-html, .katex-html *") || [];
      let fallbackTop = scrollerRect.top ?? 0;
      let fallbackBottom = scrollerRect.bottom ?? scrollerRect.height ?? 0;
      descendants.forEach((element) => {
        if (element.closest?.("svg")) return;
        const rect = element.getBoundingClientRect?.();
        if (!rect || !Number.isFinite(rect.bottom)) return;
        if (Number.isFinite(rect.top)) fallbackTop = Math.min(fallbackTop, rect.top);
        fallbackBottom = Math.max(fallbackBottom, rect.bottom);
      });
      const fallbackTopOverflow = Math.max(0, (scrollerRect.top ?? 0) - fallbackTop);
      const fallbackBottomOverflow = Math.max(
        scrollOverflow,
        fallbackBottom - (scrollerRect.bottom ?? scrollerRect.height ?? 0),
      );
      if (fallbackTopOverflow > 0) scroller.style.paddingTop = `${Math.ceil(basePaddingTop + fallbackTopOverflow)}px`;
      if (fallbackBottomOverflow > 0) scroller.style.paddingBottom = `${Math.ceil(basePaddingBottom + fallbackBottomOverflow)}px`;
      if (fallbackTopOverflow > 0 || fallbackBottomOverflow > 0) {
        scroller.style.minHeight = `${Math.ceil((scrollerRect.height || 0) + fallbackTopOverflow + fallbackBottomOverflow)}px`;
      }
      return;
    }

    if (topOverflow > 0) scroller.style.paddingTop = `${Math.ceil(basePaddingTop + topOverflow)}px`;
    if (bottomOverflow > 0) scroller.style.paddingBottom = `${Math.ceil(basePaddingBottom + bottomOverflow)}px`;
    if (topOverflow > 0 || bottomOverflow > 0) {
      scroller.style.minHeight = `${Math.ceil((scrollerRect.height || 0) + topOverflow + bottomOverflow)}px`;
    }
  });
}

export function scheduleMathDisplayLayout(container) {
  const document = container?.ownerDocument;
  const view = document?.defaultView;
  if (!document || !view) return;
  const fit = () => {
    if (container.isConnected) fitMathDisplays(container);
  };
  view.requestAnimationFrame(() => {
    fit();
    view.requestAnimationFrame(fit);
  });
  document.fonts?.ready.then(fit).catch(() => {});
  const katexStylesheet = document.querySelector?.("link[data-apicheck-katex]");
  if (katexStylesheet && !katexStylesheet.sheet) {
    katexStylesheet.addEventListener?.("load", fit, { once: true });
  }
}
