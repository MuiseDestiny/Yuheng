const anchors = ".test-row, .svg-result-card, .fp-card, .check-matrix > .check-card, .model-ranking, .tl-run";
const correction = new WeakMap();

// Measure immediately around each render so a streamed response never restores
// a position captured before the user scrolled.
export function keepWorkspacePosition(element, render, preferred) {
  const scroll = element?.closest(".workspace-scroll");
  if (!scroll || scroll.scrollTop <= 0 || !element.getClientRects().length) return render();
  const viewport = scroll.getBoundingClientRect();
  const top = viewport.top + (parseFloat(getComputedStyle(scroll).scrollPaddingTop) || 0);
  let anchor = preferred;
  let bounds = anchor?.getBoundingClientRect();
  if (!bounds || bounds.bottom <= top || bounds.top >= viewport.bottom) {
    anchor = null;
    for (const item of scroll.querySelectorAll(anchors)) {
      const box = item.getBoundingClientRect();
      if (box.bottom <= top || box.top >= viewport.bottom) continue;
      if (!anchor || box.top >= top - 1) {
        anchor = item;
        bounds = box;
      }
      // Prefer a card whose heading is visible. The height of a clipped card
      // can change while the user is reading the card below it.
      if (box.top >= top - 1) break;
    }
  }
  render();
  if (anchor?.isConnected && anchor.getClientRects().length) {
    const position = scroll.scrollTop;
    const previous = correction.get(scroll);
    const remainder = previous?.position === position && previous.anchor === anchor ? previous.remainder : 0;
    const shift = anchor.getBoundingClientRect().top - bounds.top + remainder;
    const pixels = Math.round(shift);
    if (pixels) scroll.scrollTop = position + pixels;
    correction.set(scroll, { anchor, position:scroll.scrollTop, remainder:shift - pixels });
  }
}
