const KATEX_STYLESHEET_URL = new URL("./vendor/katex/katex.min.css", import.meta.url).href;

export function ensureKatexStylesheet(document) {
  if (!document?.head || !document.createElement) return null;
  const existing = document.querySelector?.("link[data-apicheck-katex]");
  if (existing) return existing;

  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = KATEX_STYLESHEET_URL;
  stylesheet.dataset.apicheckKatex = "";
  document.head.append(stylesheet);
  return stylesheet;
}

export function createMarkdownRuntimeLoader(importRuntime = async () => {
  const [markdown, layout] = await Promise.all([
    import("./markdown.js"),
    import("./math-layout.js"),
  ]);
  return {
    renderMarkdown: markdown.renderMarkdown,
    scheduleMathDisplayLayout: layout.scheduleMathDisplayLayout,
  };
}) {
  let runtimePromise;
  return (document) => {
    ensureKatexStylesheet(document);
    runtimePromise ||= importRuntime();
    return runtimePromise;
  };
}

export const loadMarkdownRuntime = createMarkdownRuntimeLoader();

export function warmMarkdownRuntime(document) {
  loadMarkdownRuntime(document).catch(() => {});
}

export async function renderMarkdownInto(container, value, loader = loadMarkdownRuntime) {
  const source = String(value ?? "");
  const renderToken = {};
  container.__apicheckMarkdownRender = renderToken;
  container.textContent = source;
  container.classList?.add("markdown-pending");

  try {
    const runtime = await loader(container.ownerDocument);
    if (container.__apicheckMarkdownRender !== renderToken || !container.isConnected) return false;
    container.innerHTML = runtime.renderMarkdown(source);
    container.classList?.remove("markdown-pending");
    runtime.scheduleMathDisplayLayout(container);
    return true;
  } catch {
    if (container.__apicheckMarkdownRender === renderToken) container.classList?.remove("markdown-pending");
    return false;
  }
}
