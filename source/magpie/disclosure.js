// Keep native summary activation and lazy content. Leave details open until
// the closing animation ends so nested scroll positions survive a reversal.
export function animateDisclosure(disclosure, {prepare, remember, reveal} = {}) {
  const summary = disclosure.querySelector(":scope > summary");
  let motion;
  if (prepare || remember) disclosure.addEventListener("toggle", () => {
    if (!disclosure.isConnected || motion) return;
    if (disclosure.open) prepare?.();
    remember?.(disclosure.open);
  });
  summary.addEventListener("click", event => {
    if (event.defaultPrevented || !disclosure.animate) return;
    if (!motion && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    const opening = !disclosure.open || disclosure.classList.contains("closing");
    remember?.(opening);
    disclosure.classList.toggle("closing", !opening);
    if (motion) {
      motion.reverse();
      return;
    }
    if (opening) {
      prepare?.();
      disclosure.open = true;
    }
    // Timeline details arrive asynchronously. A fractional grid row follows
    // their changing height, including images decoded after the first frame.
    let closed, open;
    if (reveal) {
      closed = {gridTemplateRows:"0fr"};
      open = {gridTemplateRows:"1fr"};
    } else {
      const box = disclosure.getBoundingClientRect();
      const style = getComputedStyle(disclosure);
      const bottom = parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth);
      closed = {height:(summary.getBoundingClientRect().bottom - box.top + bottom) + "px"};
      open = {height:box.height + "px"};
    }
    disclosure.classList.add("animating");
    motion = (reveal || disclosure).animate(opening ? [closed,open] : [open,closed], {
      duration:210, easing:"cubic-bezier(.25,.7,.25,1)", fill:"both",
    });
    motion.onfinish = () => {
      disclosure.open = !disclosure.classList.contains("closing");
      disclosure.classList.remove("animating","closing");
      motion.cancel();
      motion = null;
    };
  });
}
