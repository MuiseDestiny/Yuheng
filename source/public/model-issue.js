export function modelIssue(error) {
  if (typeof error !== "string") return null;
  if (/^HTTP 403:.*\bonly serves official Claude Code CLI requests\b/i.test(error)) {
    return { label: "渠道仅支持 Claude Code CLI", hint: "可复制题目到官方 Claude Code CLI 中运行，或换用服务商提供的支持 API 调用的渠道。", lookup: false, copyPrompt: true };
  }
  if (/^HTTP (400|404|503):.*(?:unknown provider for model|no (?:available )?(?:provider|channel) for model)/i.test(error)) {
    return { label: "上游无法路由此模型", hint: "服务商没有为这个模型匹配到生成服务。即使目录列出了它，也可能暂时不可用。可选择其他模型，或联系服务商核对路由。", lookup: true };
  }
  if (/^HTTP (400|403|404):.*(?:model\b.*(?:not supported|not found|does not exist|not available)|model_not_found|unsupported model)/i.test(error)) {
    return { label: "模型不可用", hint: "当前账号无法使用这个模型 ID。请拉取模型，核对完整名称和后缀，再保存重测。", lookup: true };
  }
  if (/^HTTP 429:/.test(error)) return { label: "上游限流或额度不足", hint: "请稍后重试；若持续出现，请核对服务商的限额或余额。", lookup: false };
  return null;
}
