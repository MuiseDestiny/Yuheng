import katex from "./vendor/katex/katex.mjs";
import { Marked } from "./vendor/marked/marked.esm.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeLinkHref(value) {
  const href = String(value ?? "").trim();
  if (!href || /[\u0000-\u001f\u007f-\u009f]/.test(href)) return null;
  try {
    const parsed = new URL(href, "https://markdown.invalid/");
    return ["http:", "https:", "mailto:"].includes(parsed.protocol) ? href : null;
  } catch {
    return null;
  }
}

function safeImageSource(value) {
  const source = String(value ?? "").trim();
  if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(source)) return source;
  if (/^(?:\.?\.?\/|#|\?)/.test(source) && !source.startsWith("//")) return source;
  return null;
}

function renderFormula(formula, displayMode) {
  const rendered = katex.renderToString(formula.trim(), {
    displayMode,
    output: "htmlAndMathml",
    strict: "ignore",
    throwOnError: false,
    trust: false,
  });
  return displayMode
    ? `<div class="math-display"><div class="math-scroll">${rendered}</div></div>\n`
    : `<span class="math-inline">${rendered}</span>`;
}

const mathBlock = {
  name: "mathBlock",
  level: "block",
  start(source) {
    const positions = [source.indexOf("$$"), source.indexOf("\\["), source.indexOf("\\begin{")].filter((position) => position >= 0);
    return positions.length ? Math.min(...positions) : undefined;
  },
  tokenizer(source) {
    const delimited = /^ {0,3}(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])(?:[ \t]*\n+|[ \t]*$)/.exec(source);
    if (delimited) return { type: "mathBlock", raw: delimited[0], text: delimited[1] ?? delimited[2], display: true };
    const environment = /^ {0,3}(\\begin\{([A-Za-z*]+)\}[\s\S]+?\\end\{\2\})(?:[ \t]*\n+|[ \t]*$)/.exec(source);
    if (environment) return { type: "mathBlock", raw: environment[0], text: environment[1], display: true };
  },
  renderer(token) {
    return renderFormula(token.text, true);
  },
};

const mathInline = {
  name: "mathInline",
  level: "inline",
  start(source) {
    const positions = [source.indexOf("$$"), source.indexOf("\\["), source.indexOf("\\("), source.indexOf("$")].filter((position) => position >= 0);
    return positions.length ? Math.min(...positions) : undefined;
  },
  tokenizer(source) {
    const displayDollar = /^\$\$([^\n]+?)\$\$/.exec(source);
    if (displayDollar) return { type: "mathInline", raw: displayDollar[0], text: displayDollar[1], display: true };
    const displayBracket = /^\\\[([\s\S]+?)\\\]/.exec(source);
    if (displayBracket) return { type: "mathInline", raw: displayBracket[0], text: displayBracket[1], display: true };
    const inlineBracket = /^\\\(([^\n]+?)\\\)/.exec(source);
    if (inlineBracket) return { type: "mathInline", raw: inlineBracket[0], text: inlineBracket[1], display: false };
    const inlineDollar = /^\$(?!\$)((?:\\.|[^$\n])+?)\$(?!\$)/.exec(source);
    if (inlineDollar) return { type: "mathInline", raw: inlineDollar[0], text: inlineDollar[1], display: false };
  },
  renderer(token) {
    return renderFormula(token.text, token.display);
  },
};

const markdownParser = new Marked({
  breaks: true,
  extensions: [mathBlock, mathInline],
  gfm: true,
});

function createRenderer() {
  const renderer = new markdownParser.Renderer();
  renderer.html = ({ text }) => escapeHtml(text);
  renderer.link = function ({ href, title, tokens }) {
    const label = this.parser.parseInline(tokens);
    const safeHref = safeLinkHref(href);
    if (!safeHref) return label;
    const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
    return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer"${titleAttribute}>${label}</a>`;
  };
  renderer.image = ({ href, title, text }) => {
    const source = safeImageSource(href);
    const alt = escapeHtml(text || "图片");
    if (!source) return `<span class="markdown-image-alt">[${alt}]</span>`;
    const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
    return `<img src="${escapeHtml(source)}" alt="${alt}" loading="lazy"${titleAttribute}>`;
  };
  return renderer;
}

export function renderMarkdown(markdown) {
  return markdownParser.parse(String(markdown ?? ""), {
    async: false,
    renderer: createRenderer(),
  });
}
