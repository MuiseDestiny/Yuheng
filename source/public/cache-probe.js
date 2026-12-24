const MAX_PROMPT_LENGTH = 32_000;
export const MAX_CONVERSATION_LENGTH = 96_000;

function cachePrefix(records) {
  return [
    "=== STATIC CACHE PROBE CONTEXT ===",
    "These neutral records are fixed reference material for cache measurement. They are unrelated to the question, do not supply a solution, and do not change the requested task. Answer only the final question.",
    ...Array.from({ length: records }, (_, index) =>
      `Neutral record ${(index + 1).toString(2).padStart(8, "0")}: archive label remains stable; paper folder rests on a shelf beside a plain envelope; the reference entry contains no task-specific information and no proposed solution.`),
    "=== END STATIC CONTEXT ===",
    "=== ORIGINAL QUESTION ===",
    "",
  ].join("\n");
}

const CACHE_PROBE_PREFIX = cachePrefix(64);
const CONVERSATION_PREFIX = cachePrefix(192);

export function buildComparePrompt(prompt, { cacheProbe = false, conversation = false } = {}) {
  if (conversation === true) {
    const effective = `${CONVERSATION_PREFIX}${prompt}`;
    if (effective.length > MAX_CONVERSATION_LENGTH) throw new Error("长对话上下文不能超过 96,000 个字符");
    return effective;
  }
  if (cacheProbe !== true) return prompt;
  const effectivePrompt = `${CACHE_PROBE_PREFIX}${prompt}`;
  if (effectivePrompt.length > MAX_PROMPT_LENGTH) throw new Error("缓存探测上下文与提示词合计不能超过 32,000 个字符");
  return effectivePrompt;
}

/** Replay only this model's visible answers; never manufacture assistant replies. */
export function buildConversationMessages(prompt, history = []) {
  if (!Array.isArray(history) || history.length > 18 || history.length % 2 !== 0) throw new Error("对话历史必须是最多 9 轮完整问答");
  const messages = history.map((message, index) => {
    const role = index % 2 === 0 ? "user" : "assistant";
    if (message?.role !== role || typeof message.content !== "string" || !message.content.trim()) throw new Error("对话历史的角色或内容无效");
    return { role, content: message.content };
  });
  if (!messages.length) messages.push({ role: "user", content: buildComparePrompt(prompt, { conversation: true }) });
  else {
    if (messages[0].content !== buildComparePrompt(prompt, { conversation: true })) throw new Error("长对话首条消息与固定上下文不匹配，请重新开始测试");
    messages.push({ role: "user", content: prompt });
  }
  if (messages.reduce((sum, message) => sum + message.content.length, 0) > MAX_CONVERSATION_LENGTH) throw new Error("长对话上下文超过 96,000 个字符；为保留缓存前缀，测试已停止而非截断历史");
  return messages;
}
