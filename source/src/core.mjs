const STATUS_WEIGHTS = {
  pass: 0,
  info: 0,
  skip: 0,
  warn: 1,
  fail: 1,
};

export function normalizeBaseUrl(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("API Base URL 不能为空");
  }

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("API Base URL 格式无效");
  }

  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new Error("仅支持 HTTP 或 HTTPS API 地址");
  }
  if (url.username || url.password) {
    throw new Error("API 地址不能包含用户名或密码");
  }

  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url;
}

export function buildEndpoint(baseUrl, resource, version = "v1") {
  const url = normalizeBaseUrl(baseUrl);
  const cleanResource = String(resource).replace(/^\/+/, "");
  let basePath = url.pathname.replace(/\/+$/, "");
  const versioned = version === "v1beta" ? /\/v1(?:beta|alpha)?$/i.test(basePath) : /\/v1$/i.test(basePath);
  if (!versioned) {
    basePath = `${basePath}/${version}`.replace(/\/{2,}/g, "/");
  }
  url.pathname = `${basePath}/${cleanResource}`.replace(/\/{2,}/g, "/");
  return url;
}

function ipv4ToInt(address) {
  return address
    .split(".")
    .map(Number)
    .reduce((value, octet) => ((value << 8) | octet) >>> 0, 0);
}

function inCidr(address, network, prefix) {
  const addressInt = ipv4ToInt(address);
  const networkInt = ipv4ToInt(network);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (addressInt & mask) === (networkInt & mask);
}

export function isPrivateAddress(rawAddress) {
  const address = String(rawAddress).toLowerCase().replace(/^\[|\]$/g, "");
  const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(address) &&
    address.split(".").every((part) => Number(part) <= 255);
  if (isIpv4) {
    return [
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10],
      ["127.0.0.0", 8],
      ["169.254.0.0", 16],
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 4],
      ["240.0.0.0", 4],
    ].some(([network, prefix]) => inCidr(address, network, prefix));
  }

  if (address.includes(":")) {
    if (address.startsWith("::ffff:")) {
      return isPrivateAddress(address.slice(7));
    }
    return (
      address === "::" ||
      address === "::1" ||
      address.startsWith("fc") ||
      address.startsWith("fd") ||
      /^fe[89ab]/.test(address) ||
      address.startsWith("ff") ||
      address.startsWith("2001:db8")
    );
  }

  return true;
}

export function parseProviderResponse(payload, preferredWire = "auto") {
  if (!payload || typeof payload !== "object") {
    throw new Error("上游返回的不是 JSON 对象");
  }

  if (preferredWire === "gemini" || Array.isArray(payload.candidates)) {
    const candidate = geminiCandidate(payload);
    const error = geminiError(payload);
    if (error) throw new Error(error);
    if (!candidate || !Array.isArray(candidate.content?.parts)) throw new Error("响应中缺少 Gemini candidates/content/parts 字段");
    if (candidate.finishReason !== "STOP") throw new Error("Gemini 响应缺少 STOP 完成信号");
    const { textDelta: text, reasoningDelta: reasoningText } = geminiDeltas(payload);
    return {
      wire: "gemini", text: text.trim(), reasoningText: reasoningText.trim(), thinking: reasoningText.trim(),
      id: payload.responseId ?? null, model: payload.modelVersion ?? null, object: "generateContentResponse",
      systemFingerprint: null, usage: normalizeGeminiUsage(payload.usageMetadata), raw: payload,
    };
  }

  if (preferredWire === "anthropic" || payload.type === "message" && Array.isArray(payload.content)) {
    if (payload.type === "error") throw new Error(String(payload.error?.message || "Anthropic 请求失败"));
    if (payload.type !== "message" || !Array.isArray(payload.content)) throw new Error("响应中缺少 Anthropic message/content 字段");
    const text = payload.content.filter((part) => part?.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n").trim();
    const reasoningText = payload.content.filter((part) => part?.type === "thinking" && typeof part.thinking === "string").map((part) => part.thinking).join("\n\n").trim();
    return {
      wire: "anthropic", text, reasoningText, thinking: reasoningText,
      id: payload.id ?? null, model: payload.model ?? null, object: payload.type,
      systemFingerprint: null, usage: normalizeAnthropicUsage(payload.usage), raw: payload,
    };
  }

  const looksLikeResponses =
    preferredWire === "responses" ||
    payload.object === "response" ||
    Array.isArray(payload.output);

  if (looksLikeResponses) {
    let text = typeof payload.output_text === "string" ? payload.output_text : "";
    const reasoningParts = [];
    if (!text && Array.isArray(payload.output)) {
      text = payload.output
        .flatMap((item) => (Array.isArray(item?.content) ? item.content : []))
        .filter((item) => item?.type === "output_text" && typeof item.text === "string")
        .map((item) => item.text)
        .join("\n");
    }
    if (Array.isArray(payload.output)) {
      for (const item of payload.output) {
        if (item?.type !== "reasoning") continue;
        const summary = Array.isArray(item.summary) ? item.summary : [];
        for (const part of summary) {
          if (typeof part?.text === "string") reasoningParts.push(part.text);
        }
        const content = Array.isArray(item.content) ? item.content : [];
        for (const part of content) {
          if (["reasoning_text", "summary_text"].includes(part?.type) && typeof part.text === "string") {
            reasoningParts.push(part.text);
          }
        }
      }
    }
    const topLevelSummary = payload.reasoning?.summary;
    if (typeof topLevelSummary === "string") reasoningParts.push(topLevelSummary);
    if (Array.isArray(topLevelSummary)) {
      for (const part of topLevelSummary) {
        if (typeof part?.text === "string") reasoningParts.push(part.text);
      }
    }
    const reasoningText = [...new Set(reasoningParts.map((part) => part.trim()).filter(Boolean))].join("\n\n");
    return {
      wire: "responses",
      text: text.trim(),
      reasoningText,
      thinking: reasoningText,
      id: payload.id ?? null,
      model: payload.model ?? null,
      object: payload.object ?? null,
      systemFingerprint: payload.system_fingerprint ?? null,
      usage: normalizeUsage(payload.usage),
      raw: payload,
    };
  }

  const choice = payload.choices?.[0];
  if (!choice) {
    throw new Error("响应中缺少 output 或 choices 字段");
  }
  const content = choice.message?.content;
  const contentParts = Array.isArray(content) ? content : [];
  const reasoningContent = contentParts
    .filter((part) => ["reasoning", "reasoning_text", "summary_text"].includes(part?.type))
    .map((part) => part?.text)
    .filter((value) => typeof value === "string");
  const text = Array.isArray(content)
    ? contentParts
      .filter((part) => !["reasoning", "reasoning_text", "summary_text"].includes(part?.type))
      .map((part) => part?.text ?? "")
      .join("\n")
    : String(content ?? "");
  const reasoningCandidates = [
    ...reasoningContent,
    choice.message?.reasoning_content,
    choice.message?.reasoningContent,
    choice.message?.reasoning,
    choice.reasoning_content,
    choice.reasoningContent,
  ];
  const reasoningText = reasoningCandidates
    .flatMap((value) => Array.isArray(value) ? value : [value])
    .map((value) => typeof value === "string" ? value : value?.text)
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => value.trim())
    .filter((value, index, values) => values.indexOf(value) === index)
    .join("\n\n");
  return {
    wire: "chat-completions",
    text: text.trim(),
    reasoningText,
    thinking: reasoningText,
    id: payload.id ?? null,
    model: payload.model ?? null,
    object: payload.object ?? null,
    systemFingerprint: payload.system_fingerprint ?? null,
    usage: normalizeUsage(payload.usage),
    raw: payload,
  };
}

export function parseProviderStreamEvent(payload, preferredWire = "auto") {
  if (!payload || typeof payload !== "object") return { textDelta: "", reasoningDelta: "", done: false, finalPayload: null };
  if (preferredWire === "gemini" || Array.isArray(payload.candidates)) {
    return { ...geminiDeltas(payload), done: geminiCandidate(payload)?.finishReason === "STOP", finalPayload: null };
  }
  if (preferredWire === "anthropic" || /^(?:message_|content_block_)/.test(payload.type || "")) {
    const block = payload.type === "content_block_start" ? payload.content_block : null;
    const delta = payload.type === "content_block_delta" ? payload.delta : null;
    return {
      textDelta: block?.type === "text" ? block.text || "" : delta?.type === "text_delta" ? delta.text || "" : "",
      reasoningDelta: block?.type === "thinking" ? block.thinking || "" : delta?.type === "thinking_delta" ? delta.thinking || "" : "",
      done: payload.type === "message_stop",
      finalPayload: null,
    };
  }
  const looksLikeResponses = preferredWire === "responses" || typeof payload.type === "string" && payload.type.startsWith("response.");
  if (looksLikeResponses) {
    const type = payload.type || "";
    const finalPayload = type === "response.completed" && payload.response && typeof payload.response === "object"
      ? payload.response
      : null;
    let textDelta = "";
    let reasoningDelta = "";
    if (type === "response.output_text.delta") textDelta = typeof payload.delta === "string" ? payload.delta : "";
    if (type === "response.reasoning_summary_text.delta") reasoningDelta = typeof payload.delta === "string" ? payload.delta : "";
    if (type === "response.reasoning_summary_part.added" && typeof payload.part?.text === "string") reasoningDelta = payload.part.text;
    if (type === "response.output_item.done" && payload.item?.type === "reasoning") {
      reasoningDelta = (payload.item.summary || [])
        .map((part) => part?.text)
        .filter((value) => typeof value === "string")
        .join("\n\n");
    }
    return { textDelta, reasoningDelta, done: type === "response.completed", finalPayload };
  }

  const delta = payload.choices?.[0]?.delta || {};
  const reasoningValue = delta.reasoning_content ?? delta.reasoningContent ?? delta.reasoning ?? "";
  const reasoningDelta = Array.isArray(reasoningValue)
    ? reasoningValue.map((value) => typeof value === "string" ? value : value?.text).filter(Boolean).join("\n")
    : typeof reasoningValue === "string" ? reasoningValue : reasoningValue?.text || "";
  const textDelta = typeof delta.content === "string"
    ? delta.content
    : Array.isArray(delta.content)
      ? delta.content.filter((part) => !["reasoning", "reasoning_text", "summary_text"].includes(part?.type)).map((part) => part?.text || "").join("")
      : "";
  return {
    textDelta,
    reasoningDelta,
    done: Boolean(payload.choices?.[0]?.finish_reason),
    finalPayload: null,
  };
}

export function createProviderStreamAccumulator(preferredWire = "auto") {
  let text = "";
  let reasoningText = "";
  let finalPayload = null;
  let streamUsage = null;
  let streamId = null;
  let streamModel = null;
  let lastEvent = null;
  let nativeStream = preferredWire === "anthropic";
  let nativeStarted = false;
  let nativeStopped = false;
  let geminiStream = preferredWire === "gemini";
  let geminiStopped = false;
  let streamError = null;

  return {
    push(event) {
      if (Array.isArray(event?.candidates) || event?.promptFeedback) geminiStream = true;
      if (geminiStream) {
        streamError = geminiError(event) || streamError;
        if (geminiCandidate(event)?.finishReason === "STOP") geminiStopped = true;
        if (event?.usageMetadata) streamUsage = { ...streamUsage, ...event.usageMetadata };
        if (typeof event?.responseId === "string") streamId = event.responseId;
        if (typeof event?.modelVersion === "string") streamModel = event.modelVersion;
      }
      if (event?.type === "message_start") {
        nativeStream = true;
        nativeStarted = true;
        streamId = event.message?.id || null;
        streamModel = event.message?.model || null;
        streamUsage = event.message?.usage || null;
      }
      if (nativeStream && event?.type === "message_stop") nativeStopped = true;
      // Store protocol errors: transports may deliberately ignore malformed SSE frames.
      if (nativeStream && event?.type === "error") streamError = String(event.error?.message || "Anthropic 流式请求失败");
      if (event?.usage && typeof event.usage === "object") {
        streamUsage = nativeStream ? { ...streamUsage, ...event.usage } : event.usage;
      }
      if (typeof event?.id === "string") streamId = event.id;
      if (typeof event?.model === "string") streamModel = event.model;
      const parsed = parseProviderStreamEvent(event, preferredWire);
      text += parsed.textDelta || "";
      reasoningText += parsed.reasoningDelta || "";
      if (parsed.finalPayload) finalPayload = parsed.finalPayload;
      lastEvent = event;
      return parsed;
    },
    finish() {
      if (streamError) throw new Error(streamError);
      if (geminiStream && !geminiStopped) throw new Error("Gemini 流在 STOP 完成信号前中断");
      if (nativeStream && (!nativeStarted || !nativeStopped)) throw new Error("Anthropic 流在 message_stop 完成信号前中断");
      const completed = finalPayload ? parseProviderResponse(finalPayload, preferredWire) : null;
      const completedUsage = completed?.usage;
      const usage = completedUsage && Object.values(completedUsage).some((value) => value !== null && value !== undefined)
        ? completedUsage
        : geminiStream ? normalizeGeminiUsage(streamUsage || {}) : nativeStream ? normalizeAnthropicUsage(streamUsage || {}) : normalizeUsage(streamUsage || {});
      return {
        wire: geminiStream ? "gemini" : nativeStream ? "anthropic" : completed?.wire || (preferredWire === "responses" ? "responses" : "chat-completions"),
        text: text || completed?.text || "",
        reasoningText: reasoningText || completed?.reasoningText || "",
        thinking: reasoningText || completed?.reasoningText || "",
        id: completed?.id || streamId || null,
        model: completed?.model || streamModel || null,
        usage,
        raw: completed?.raw || lastEvent,
      };
    },
  };
}

export function parseProviderStreamEvents(events, preferredWire = "auto") {
  const accumulator = createProviderStreamAccumulator(preferredWire);
  for (const event of Array.isArray(events) ? events : []) accumulator.push(event);
  return accumulator.finish();
}

function geminiCandidate(payload) {
  return payload?.candidates?.find((candidate) => candidate?.index === 0 || candidate?.index == null);
}

function geminiDeltas(payload) {
  const parts = geminiCandidate(payload)?.content?.parts || [];
  return {
    textDelta: parts.filter((part) => part?.thought !== true && typeof part?.text === "string").map((part) => part.text).join(""),
    reasoningDelta: parts.filter((part) => part?.thought === true && typeof part?.text === "string").map((part) => part.text).join(""),
  };
}

function geminiError(payload) {
  if (payload?.error) return String(payload.error.message || "Gemini 请求失败");
  if (payload?.promptFeedback?.blockReason) return `Gemini 提示词被阻止（${payload.promptFeedback.blockReason}）`;
  const reason = geminiCandidate(payload)?.finishReason;
  return reason && reason !== "STOP" ? `Gemini 生成未完整完成（${reason}）` : null;
}

export function normalizeGeminiUsage(usage = {}) {
  const source = usage && typeof usage === "object" && !Array.isArray(usage) ? usage : {};
  const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const add = (first, second) => count(first) !== null && count(second) !== null ? count(first + second) : null;
  return normalizeUsage({
    inputTokens: add(source.promptTokenCount, source.toolUsePromptTokenCount ?? 0),
    outputTokens: add(source.candidatesTokenCount, source.thoughtsTokenCount ?? 0),
    totalTokens: source.totalTokenCount,
    reasoningTokens: source.thoughtsTokenCount,
    cachedInputTokens: source.cachedContentTokenCount,
  });
}

export function normalizeUsage(usage = {}) {
  const source = usage && typeof usage === "object" && !Array.isArray(usage) ? usage : {};
  const tokenCount = (...values) => {
    const present = values.filter((value) => value !== null && value !== undefined);
    if (!present.length) return null;
    const first = present[0];
    return Number.isSafeInteger(first) && first >= 0 && present.every((value) => value === first)
      ? first === 0 ? 0 : first
      : null;
  };
  const inputTokens = tokenCount(source.input_tokens, source.prompt_tokens, source.inputTokens);
  const outputTokens = tokenCount(source.output_tokens, source.completion_tokens, source.outputTokens);
  const totalTokens = source.total_tokens == null && source.totalTokens == null
    ? tokenCount(inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null)
    : tokenCount(source.total_tokens, source.totalTokens);
  const reasoningTokens = tokenCount(
    source.output_tokens_details?.reasoning_tokens,
    source.completion_tokens_details?.reasoning_tokens,
    source.reasoningTokens,
  );
  const cachedInputTokens = tokenCount(
    source.input_tokens_details?.cached_tokens,
    source.prompt_tokens_details?.cached_tokens,
    source.cachedInputTokens,
    source.prompt_cache_hit_tokens,
    source.input_cached_tokens,
    source.cached_input_tokens,
  );
  return {
    inputTokens,
    outputTokens,
    totalTokens,
    reasoningTokens: reasoningTokens !== null && outputTokens !== null && reasoningTokens > outputTokens ? null : reasoningTokens,
    cachedInputTokens: cachedInputTokens !== null && inputTokens !== null && cachedInputTokens > inputTokens ? null : cachedInputTokens,
  };
}

export function normalizeAnthropicUsage(usage = {}) {
  const source = usage && typeof usage === "object" && !Array.isArray(usage) ? usage : {};
  const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const uncached = count(source.input_tokens);
  const created = source.cache_creation_input_tokens == null ? 0 : count(source.cache_creation_input_tokens);
  const cached = source.cache_read_input_tokens == null ? 0 : count(source.cache_read_input_tokens);
  const input = [uncached, created, cached].every((value) => value !== null) ? count(uncached + created + cached) : null;
  return {
    ...normalizeUsage({ inputTokens: input, outputTokens: source.output_tokens, cachedInputTokens: source.cache_read_input_tokens }),
    // Cache writes have a different tariff. Keep the counter so cost estimates cannot claim full coverage.
    cacheCreationInputTokens: source.cache_creation_input_tokens == null ? null : created,
  };
}

export function extractJson(text) {
  if (typeof text !== "string") return null;
  const unfenced = text.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(unfenced.slice(start, end + 1));
  } catch {
    return null;
  }
}

function roundScorePoint(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function computeSummary(checks) {
  const riskScore = Math.min(
    100,
    checks.reduce((total, check) => {
      if (!STATUS_WEIGHTS[check.status]) return total;
      return total + (Number.isFinite(check.risk) ? check.risk : 0);
    }, 0),
  );
  const connection = checks.find((check) => check.id === "connectivity");
  // A skipped check is still part of the completed report; its evidence says why it was not evaluated.
  const completed = checks.length;
  const failed = checks.filter((check) => check.status === "fail").length;
  const warned = checks.filter((check) => check.status === "warn").length;
  const reproducible = checks.filter(
    (check) => check.verification === "reproducible" && check.status !== "skip",
  ).length;
  const indeterminate = checks.filter(
    (check) =>
      check.status === "skip" ||
      ["metadata", "self-report", "not-run", "unknown"].includes(check.verification),
  ).length;
  const identityUnverified = checks.some((check) => check.identity === "unverified");
  const totalScoreWeight = checks.reduce(
    (total, check) => total + (Number.isFinite(check.weight) && check.weight > 0 ? check.weight : 0),
    0,
  );
  const scoredChecks = checks.filter(
    (check) =>
      Number.isFinite(check.weight) &&
      check.weight > 0 &&
      Number.isFinite(check.quality) &&
      check.status !== "skip",
  );
  const scoredWeight = scoredChecks.reduce((total, check) => total + check.weight, 0);
  const earnedScore = scoredChecks.reduce(
    (total, check) => total + check.weight * Math.min(1, Math.max(0, check.quality)),
    0,
  );
  const overallScore = Math.round(earnedScore);
  const scoreCoverage = totalScoreWeight > 0 ? Math.round((scoredWeight / totalScoreWeight) * 100) : 0;
  const rawOverallScore = roundScorePoint(earnedScore);
  const deductedScore = roundScorePoint(Math.max(0, totalScoreWeight - earnedScore));
  const scoreDeductions = checks
    .filter((check) => Number.isFinite(check.weight) && check.weight > 0)
    .map((check) => {
      const assessed = Number.isFinite(check.quality) && check.status !== "skip";
      const quality = assessed ? Math.min(1, Math.max(0, check.quality)) : 0;
      const earned = roundScorePoint(check.weight * quality);
      return {
        id: check.id,
        title: check.title,
        weight: check.weight,
        earned,
        deducted: roundScorePoint(Math.max(0, check.weight - check.weight * quality)),
        assessed,
        status: check.status,
        reason: check.scoreReason || check.evidence || (assessed ? "本项未获满分" : "本项未完成评估"),
      };
    })
    .filter((item) => item.deducted > 0)
    .sort((left, right) => right.deducted - left.deducted);
  const score = {
    overallScore,
    rawOverallScore,
    deductedScore,
    scoreCoverage,
    scoredWeight,
    totalScoreWeight,
    scoreDeductions,
  };

  if (connection?.status === "fail") {
    return {
      level: "incomplete",
      label: "检测未完成",
      description: "接口连接失败，无法对模型身份做进一步判断。",
      riskScore,
      completed,
      failed,
      warned,
      reproducible,
      indeterminate,
      identity: "unverified",
      identityLabel: "身份未验证",
      ...score,
    };
  }
  if (riskScore >= 35) {
    return {
      level: "high",
      label: "行为高关注",
      description: "发现强行为异常，需要人工复核上游路由和请求日志；模型身份仍未验证。",
      riskScore,
      completed,
      failed,
      warned,
      reproducible,
      indeterminate,
      identity: "unverified",
      identityLabel: "身份未验证",
      ...score,
    };
  }
  if (riskScore >= 15) {
    return {
      level: "review",
      label: "行为建议复核",
      description: "存在不一致或兼容性问题，但不足以单独证明模型被替换；模型身份仍未验证。",
      riskScore,
      completed,
      failed,
      warned,
      reproducible,
      indeterminate,
      identity: "unverified",
      identityLabel: "身份未验证",
      ...score,
    };
  }
  return {
    level: identityUnverified ? "unverified" : "low",
    label: identityUnverified ? "身份未验证" : "未见强行为异常",
    description: identityUnverified
      ? "可复现行为探针未见强异常，但代理可改写 API 响应，无法据此证明实际模型来源。"
      : "本轮可复现行为探针未见强异常。",
    riskScore,
    completed,
    failed,
    warned,
    reproducible,
    indeterminate,
    identity: identityUnverified ? "unverified" : "not-assessed",
    identityLabel: identityUnverified ? "身份未验证" : "未评估",
    ...score,
  };
}

export function makeCheck({
  id,
  title,
  description,
  status,
  evidence,
  details = [],
  confidence = "medium",
  risk = 0,
  weight = 0,
  quality = null,
  scoreReason = null,
  verification = "unknown",
  identity = "not-assessed",
}) {
  return {
    id,
    title,
    description,
    status,
    evidence,
    details,
    confidence,
    risk,
    weight,
    quality: Number.isFinite(quality) ? Math.min(1, Math.max(0, quality)) : null,
    scoreReason,
    verification,
    identity,
  };
}
