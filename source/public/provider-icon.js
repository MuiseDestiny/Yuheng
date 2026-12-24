const OPENAI_WIRES = new Set(["responses", "chat-completions"]);
const OPENAI_ICON = { id: "openai", provider: "openai" };
const CLAUDE_ICON = { id: "claude", provider: "anthropic" };
const GEMINI_ICON = { id: "gemini", provider: "gemini" };

export function modelFamilyIconFor(model) {
  const name = String(model ?? "").trim().split("/").at(-1);
  if (/^(?:gpt|chatgpt|o[134])(?:[-.:]|$)/i.test(name)) return { ...OPENAI_ICON, label: "OpenAI 模型系列" };
  if (/^claude(?:[-.:]|$)/i.test(name)) return { ...CLAUDE_ICON, label: "Anthropic Claude 模型系列" };
  if (/^gemini(?:[-.:]|$)/i.test(name)) return { ...GEMINI_ICON, label: "Google Gemini 模型系列" };
  return null;
}

export function providerIconFor(result = {}, config = {}) {
  // A completed result's actual wire takes priority over subsequently edited settings.
  const wire = result?.wire === "anthropic" || result?.wire === "gemini" || OPENAI_WIRES.has(result?.wire)
    ? result.wire : config?.wire ?? result?.wire;
  if (wire === "gemini") return { ...GEMINI_ICON, label: "Google Gemini 原生协议" };
  return wire === "anthropic"
    ? { ...CLAUDE_ICON, label: "Anthropic Messages 协议" }
    : { ...OPENAI_ICON, label: "OpenAI 兼容协议" };
}
