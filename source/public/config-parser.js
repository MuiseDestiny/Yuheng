function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function normalizeOcrText(value) {
  return String(value || "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\u00a0/g, " ");
}

function cleanCaptured(value) {
  return String(value || "")
    .trim()
    .replace(/^["'`]+|["'`,;]+$/g, "")
    .replace(/\s+/g, "");
}

function flexibleName(name) {
  return name
    .split("_")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("[\\s_-]*");
}

function findAssignment(text, names) {
  for (const name of names) {
    const pattern = new RegExp(`(?:^|[\\s{[,])(?:["']?${flexibleName(name)}["']?)\\s*(?:=|:)\\s*["']?([^"'\\s,}]+)`, "im");
    const match = text.match(pattern);
    if (match?.[1]) return cleanCaptured(match[1]);
  }
  return null;
}

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.toString().replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

function findApiKey(text) {
  const exact = (text.match(/\bsk-[A-Za-z0-9._-]{16,}\b/) || [])[0];
  if (exact) return exact;
  for (const line of text.split(/\r?\n/)) {
    const spaced = line.match(/\bsk\s*-\s*[A-Za-z0-9._ -]{16,}/i)?.[0];
    if (spaced) return cleanCaptured(spaced).replace(/\s+/g, "");
  }
  return null;
}

export function maskApiKey(value) {
  const key = String(value || "");
  if (!key) return "";
  if (key.length <= 10) return `${key.slice(0, 3)}••••`;
  return `${key.slice(0, 6)}••••••${key.slice(-4)}`;
}

export function parseConfigText(rawText) {
  const text = normalizeOcrText(rawText).replace(/\\(?=[:/])/g, "").replace(/\\\r?\n/g, "\n");
  const urls = unique(text.match(/https?:\/\/[^\s"'<>]+/gi) || [])
    .map((value) => cleanCaptured(value))
    .map(validHttpUrl)
    .filter(Boolean);
  const nativeKey = findAssignment(text, ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"]);
  const nativeUrl = findAssignment(text, ["ANTHROPIC_BASE_URL"]);
  const geminiKey = findAssignment(text, ["GEMINI_API_KEY", "GOOGLE_API_KEY"]);
  const geminiUrl = findAssignment(text, ["GOOGLE_GEMINI_BASE_URL", "GEMINI_BASE_URL"]);
  const baseUrl = validHttpUrl(nativeUrl || geminiUrl || findAssignment(text, ["base_url", "baseUrl", "api_url", "endpoint", "url"])) || urls[0] || null;

  const assignedApiKey = nativeKey || geminiKey || findAssignment(text, ["OPENAI_API_KEY", "api_key", "apiKey", "token", "key"]);
  const apiKey = (assignedApiKey?.length >= 8 ? assignedApiKey : null) || findApiKey(text);

  const model = findAssignment(text, ["ANTHROPIC_MODEL", "GEMINI_MODEL", "model", "review_model", "model_id"]);
  const rawWire = findAssignment(text, ["wire_api", "wireApi", "api_type", "wire"]);
  const rawReasoning = findAssignment(text, ["model_reasoning_effort", "reasoning_effort", "reasoningEffort"]);
  const wireMap = {
    response: "responses",
    responses: "responses",
    chat: "chat-completions",
    chat_completions: "chat-completions",
    "chat-completions": "chat-completions",
    auto: "auto",
    anthropic: "anthropic",
    messages: "anthropic",
    "anthropic-messages": "anthropic",
    gemini: "gemini",
    google: "gemini",
    generatecontent: "gemini",
  };
  const effortMap = { none: "none", low: "low", medium: "medium", high: "high", xhigh: "xhigh" };
  const wire = wireMap[String(rawWire || "").toLowerCase()] || (nativeKey || nativeUrl ? "anthropic" : geminiKey || geminiUrl ? "gemini" : null);
  const reasoningEffort = effortMap[String(rawReasoning || "").toLowerCase()] || null;

  const fields = { baseUrl, apiKey, model, wire, reasoningEffort };
  const found = Object.values(fields).filter(Boolean).length;
  const warnings = [];
  if (!baseUrl) warnings.push("未识别到 Base URL");
  if (!apiKey) warnings.push("未识别到 API Key");
  if (!model) warnings.push("未识别到模型名");
  if (apiKey && apiKey.length < 20) warnings.push("识别到的 API Key 较短，请人工核对");
  if (apiKey && /[^\x20-\x7e]/.test(apiKey)) warnings.push("API Key 包含非 ASCII 字符，请确认粘贴内容无误");

  return {
    ...fields,
    apiKeyMasked: maskApiKey(apiKey),
    found,
    warnings,
  };
}
