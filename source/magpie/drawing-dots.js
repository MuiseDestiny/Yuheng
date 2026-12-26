const motion = matchMedia("(prefers-reduced-motion: reduce)");
const spacing = 10;

class DrawingDots extends HTMLElement {
  connectedCallback() {
    this.canvas ??= this.appendChild(document.createElement("canvas"));
    this.context = this.canvas.getContext("2d");
    if (!this.context) return;
    this.preview = this.closest(".svg-result-preview");
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(this);
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.refresh();
    });
    this.visibilityObserver.observe(this);
    this.preview.addEventListener("pointermove", this.move, { passive:true });
    this.preview.addEventListener("pointerleave", this.leave);
    motion.addEventListener("change", this.refresh);
    this.resize();
  }

  disconnectedCallback() {
    if (!this.context) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.visible = false;
    this.pointer = null;
    this.resizeObserver.disconnect();
    this.visibilityObserver.disconnect();
    this.preview.removeEventListener("pointermove", this.move);
    this.preview.removeEventListener("pointerleave", this.leave);
    motion.removeEventListener("change", this.refresh);
  }

  move = event => {
    if (event.pointerType !== "mouse" || motion.matches) return;
    const bounds = this.getBoundingClientRect();
    this.pointer = { x:event.clientX - bounds.left, y:event.clientY - bounds.top };
  };

  leave = () => { this.pointer = null; };

  resize = () => {
    const { width, height } = this.getBoundingClientRect();
    this.width = width;
    this.height = height;
    const scale = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    this.context.setTransform(scale, 0, 0, scale, 0, 0);
    this.color = getComputedStyle(this).color;
    this.x = width / 2;
    this.y = height / 2;
    this.refresh();
  };

  refresh = () => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.paint(performance.now());
  };

  paint = time => {
    const { context, width, height } = this;
    if (!width || !height) return;
    const still = motion.matches;
    const targetX = width * (0.5 + (still ? 0 : 0.17 * Math.sin(time / 1600)));
    const targetY = height * (0.5 + (still ? 0 : 0.16 * Math.cos(time / 2000)));
    const pointer = still ? null : this.pointer;
    const easing = still ? 1 : pointer ? 0.15 : 0.065;
    this.x += ((pointer?.x ?? targetX) - this.x) * easing;
    this.y += ((pointer?.y ?? targetY) - this.y) * easing;
    context.clearRect(0, 0, width, height);
    context.fillStyle = this.color;
    const reach = Math.min(width, height) * 0.48;
    for (let y = (height % spacing) / 2; y < height; y += spacing) {
      for (let x = (width % spacing) / 2; x < width; x += spacing) {
        const dx = x - this.x;
        const dy = y - this.y;
        const distance = Math.hypot(dx, dy);
        const strength = Math.max(0, 1 - distance / reach) ** 2;
        const push = 10 * strength / Math.max(distance, 1);
        context.globalAlpha = 0.24 + strength * 0.66;
        context.beginPath();
        context.arc(x + dx * push, y + dy * push, 0.8 + strength * 1.15, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (this.visible && !still) this.frame = requestAnimationFrame(this.paint);
  };
}

customElements.define("drawing-dots", DrawingDots);
