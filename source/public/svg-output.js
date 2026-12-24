/** Extract one complete SVG, including answers wrapped in Markdown or prose. */
export function extractSvgOutput(value) {
  const source = String(value ?? "");
  const start = source.search(/<svg\b/i);
  if (start < 0) return "";
  const tail = source.slice(start);
  const end = tail.match(/<\/svg\s*>/i);
  return end ? tail.slice(0, end.index + end[0].length) : "";
}

/** SVGs are loaded as images, so model scripts cannot execute in the app. */
export function svgImageSource(value) {
  const source = extractSvgOutput(value);
  if (!source) return { src: "", error: "尚未收到完整 SVG" };
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  if (document.querySelector("parsererror") || document.documentElement.localName !== "svg") {
    return { src: "", error: "SVG 格式无效，请展开源码检查" };
  }
  const root = document.documentElement;
  if (!root.hasAttribute("xmlns")) root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const markup = new XMLSerializer().serializeToString(root);
  return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`, error: "" };
}

export function renderSvgImage(container, value, { label = "模型绘制的 SVG", loading = false, emptyStatus = "未返回 SVG", onImageError } = {}) {
  const key = `${loading}:${emptyStatus}:${value}`;
  if (container.svgRenderKey === key) return;
  container.svgRenderKey = key;
  const { src, error } = svgImageSource(value);
  if (!src) {
    const status = document.createElement("p");
    status.className = "svg-preview-status";
    status.textContent = loading ? "正在绘制，收到完整 SVG 后自动显示…" : String(value || "").trim() ? error : emptyStatus;
    container.replaceChildren(status);
    return;
  }
  const image = document.createElement("img");
  image.alt = label;
  image.addEventListener("error", () => {
    if (image.parentElement !== container) return;
    const status = document.createElement("p");
    status.className = "svg-preview-status";
    status.textContent = "SVG 无法渲染，请展开源码检查";
    container.replaceChildren(status);
    onImageError?.();
  }, { once: true });
  image.src = src;
  container.replaceChildren(image);
}
