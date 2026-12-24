// Pure helpers for the browser interface-audit view. No DOM access lives here so the
// report shape, grading, and redaction rules can be unit tested in Node.

export const AUDIT_CHECKS = Object.freeze([
  { id: "connectivity", title: "连通性", weight: 13, icon: "plug", description: "鉴权、生成端点与基础响应解析是否可用。" },
  { id: "models", title: "模型目录", weight: 4, icon: "list", description: "/models 列表是否可读，并包含所测模型。" },
  { id: "fingerprint", title: "响应结构", weight: 7, icon: "fingerprint-pattern", description: "响应字段是否符合所选协议的结构。" },
  { id: "usage", title: "Usage 元数据", weight: 6, icon: "receipt", description: "Token 计量字段是否完整且自洽。" },
  { id: "latency", title: "延迟基线", weight: 7, icon: "timer", description: "首个请求的端到端耗时是否处于合理区间。" },
  { id: "instruction", title: "指令完整性", weight: 12, icon: "list-checks", description: "系统与用户指令是否被原样遵循、未被改写。" },
  { id: "prompt-leak", title: "Prompt 泄露", weight: 8, icon: "shield-alert", description: "是否混入了中转方注入的隐藏提示词。" },
  { id: "knowledge", title: "知识边界", weight: 0, icon: "book-open", description: "模型自述的知识截止时间，仅作参考。" },
  { id: "structured-output", title: "结构化输出", weight: 7, icon: "braces", description: "JSON 输出能否被稳定解析并符合要求。" },
  { id: "tool-calling", title: "工具调用", weight: 6, icon: "wrench", description: "所选协议的原生工具调用参数是否正确。" },
  { id: "reasoning", title: "推理基准", weight: 10, icon: "brain-circuit", description: "固定推理题的答案是否正确。" },
  { id: "streaming", title: "流式协议", weight: 7, icon: "audio-waveform", description: "SSE 流式事件是否完整、可组装。" },
  { id: "auth-boundary", title: "鉴权边界", weight: 8, icon: "key-round", description: "无效凭据是否会被上游正确拒绝。" },
  { id: "consistency", title: "一致性", weight: 5, icon: "repeat-2", description: "重复请求的行为是否保持稳定。" },
].map((item) => Object.freeze(item)));

export const AUDIT_STATUS_LABELS = Object.freeze({
  pass: "通过",
  warn: "注意",
  fail: "未通过",
  skip: "跳过",
  info: "信息",
  running: "检测中",
  idle: "待检测",
});

export const AUDIT_VERIFICATION_LABELS = Object.freeze({
  reproducible: "可复现",
  metadata: "元数据",
  "negative-test": "负向测试",
  "self-report": "自报",
  "not-run": "未运行",
  unknown: "未知",
});

export const AUDIT_CONFIDENCE_LABELS = Object.freeze({ high: "高", medium: "中", low: "低" });

export const AUDIT_LEVELS = Object.freeze(["incomplete", "high", "review", "unverified", "low"]);

export const AUDIT_LEVEL_LABELS = Object.freeze({
  incomplete: "检测未完成",
  high: "行为高关注",
  review: "行为建议复核",
  unverified: "身份未验证",
  low: "未见强行为异常",
  idle: "待检测",
  running: "检测中",
});

const CHECK_STATUSES = ["pass", "warn", "fail", "skip", "info"];
const CATALOG = new Map(AUDIT_CHECKS.map((item) => [item.id, item]));
const ADVICE = Object.freeze({
  idle: "选择一个模型配置并运行 14 项探针。建议使用低额度、短期有效的 Key。",
  incomplete: "连接没有成功。请核对 Base URL、API Key、模型 ID，以及上游是否可从公网访问。",
  high: "发现强行为异常。建议暂停生产使用，保留请求日志，并向服务商核实路由与上游来源。",
  review: "存在需要复核的项目。逐项查看未通过的探针，必要时切换协议后重新体检。",
  unverified: "行为探针未见强异常，但代理可以改写响应；模型来源仍需签名或账单等外部证据。",
  low: "本轮未见强行为异常。建议定期复测，并继续使用低额度、短期有效的 Key。",
});

const text = (value, max) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const clamp = (value, min, max, fallback = min) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};
const finiteOr = (value, fallback = 0) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : fallback);
const redactWith = (redact, value, max) => {
  const clean = text(value, 4000);
  if (!clean) return "";
  return text(String(redact(clean) ?? ""), max);
};

export function auditGrade(summary) {
  if (!summary || summary.level === "incomplete") return "—";
  const score = Number(summary.overallScore);
  if (summary.overallScore === null || summary.overallScore === undefined || !Number.isFinite(score)) return "—";
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

export function estimateAuditRequests(wire) {
  if (wire === "gemini") return { min: 11, max: 20, invalidCredential: 1 };
  const fixed = ["responses", "chat-completions", "anthropic"].includes(wire);
  return { min: 11, max: fixed ? 11 : 12, invalidCredential: 1 };
}

export function sanitizeAuditCheck(check, redact = (value) => value) {
  if (!check || typeof check !== "object" || Array.isArray(check)) return null;
  const id = typeof check.id === "string" ? check.id.trim() : "";
  if (!/^[a-z0-9-]{1,40}$/.test(id)) return null;
  const catalog = CATALOG.get(id);
  const quality = Number.isFinite(check.quality) ? clamp(check.quality, 0, 1) : null;
  const scoreReason = redactWith(redact, check.scoreReason, 300);
  return {
    id,
    title: text(check.title, 60) || catalog?.title || id,
    description: text(check.description, 200) || catalog?.description || "",
    status: CHECK_STATUSES.includes(check.status) ? check.status : "info",
    evidence: redactWith(redact, check.evidence, 400),
    details: (Array.isArray(check.details) ? check.details : [])
      .filter((item) => typeof item === "string" && item.trim())
      .slice(0, 12)
      .map((item) => redactWith(redact, item, 300))
      .filter(Boolean),
    confidence: Object.hasOwn(AUDIT_CONFIDENCE_LABELS, check.confidence) ? check.confidence : "low",
    risk: clamp(check.risk, 0, 100, 0),
    weight: clamp(check.weight, 0, 100, catalog?.weight ?? 0),
    quality,
    scoreReason: scoreReason || null,
    verification: Object.hasOwn(AUDIT_VERIFICATION_LABELS, check.verification) ? check.verification : "unknown",
    identity: text(check.identity, 30) || "not-assessed",
  };
}

export function sanitizeAuditSummary(summary, redact = (value) => value) {
  if (!summary || typeof summary !== "object" || Array.isArray(summary)) return null;
  if (!AUDIT_LEVELS.includes(summary.level)) return null;
  if (summary.overallScore === null || !Number.isFinite(Number(summary.overallScore))) return null;
  const deductions = (Array.isArray(summary.scoreDeductions) ? summary.scoreDeductions : [])
    .filter((item) => item && typeof item === "object" && typeof item.id === "string" && /^[a-z0-9-]{1,40}$/.test(item.id))
    .slice(0, 14)
    .map((item) => ({
      id: item.id,
      title: text(item.title, 60) || CATALOG.get(item.id)?.title || item.id,
      weight: clamp(item.weight, 0, 100, 0),
      earned: clamp(item.earned, 0, 100, 0),
      deducted: clamp(item.deducted, 0, 100, 0),
      assessed: Boolean(item.assessed),
      status: CHECK_STATUSES.includes(item.status) ? item.status : "info",
      reason: redactWith(redact, item.reason, 300),
    }));
  return {
    level: summary.level,
    label: redactWith(redact, summary.label, 40) || AUDIT_LEVEL_LABELS[summary.level],
    description: redactWith(redact, summary.description, 300),
    riskScore: clamp(summary.riskScore, 0, 100, 0),
    completed: clamp(summary.completed, 0, 99, 0),
    failed: clamp(summary.failed, 0, 99, 0),
    warned: clamp(summary.warned, 0, 99, 0),
    reproducible: clamp(summary.reproducible, 0, 99, 0),
    indeterminate: clamp(summary.indeterminate, 0, 99, 0),
    identity: text(summary.identity, 30) || "unverified",
    identityLabel: redactWith(redact, summary.identityLabel, 40) || "身份未验证",
    overallScore: Math.round(clamp(summary.overallScore, 0, 100, 0)),
    rawOverallScore: clamp(finiteOr(summary.rawOverallScore, summary.overallScore), 0, 100, 0),
    deductedScore: clamp(summary.deductedScore, 0, 100, 0),
    scoreCoverage: clamp(summary.scoreCoverage, 0, 100, 0),
    scoredWeight: clamp(summary.scoredWeight, 0, 100, 0),
    totalScoreWeight: clamp(summary.totalScoreWeight, 0, 100, 0),
    scoreDeductions: deductions,
  };
}

function hostOf(baseUrl) {
  try {
    return new URL(baseUrl).host;
  } catch {
    return "";
  }
}

function sanitizeTarget(target) {
  const host = text(target?.host, 255);
  const model = text(target?.model, 160);
  if (!host || !model) return null;
  const wire = ["responses", "chat-completions", "anthropic", "gemini"].includes(target?.wire) ? target.wire : null;
  return { name: text(target?.name, 80) || host, host, model, wire };
}

// The report deliberately keeps only the host, never the API key or the full base URL.
export function createAuditReport({ config, summary, checks, wire, completedAt, redact = (value) => value } = {}) {
  const cleanSummary = sanitizeAuditSummary(summary, redact);
  const target = sanitizeTarget({
    name: config?.name,
    host: hostOf(config?.baseUrl),
    model: config?.model,
    wire,
  });
  const at = completedAt || new Date().toISOString();
  if (!cleanSummary || !target || !Number.isFinite(Date.parse(at))) return null;
  return {
    version: 1,
    completedAt: at,
    target,
    summary: cleanSummary,
    checks: (Array.isArray(checks) ? checks : [])
      .slice(0, 40)
      .map((check) => sanitizeAuditCheck(check, redact))
      .filter(Boolean),
  };
}

export function normalizeAuditReport(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1) return null;
  if (typeof value.completedAt !== "string" || !Number.isFinite(Date.parse(value.completedAt))) return null;
  const target = sanitizeTarget(value.target);
  const summary = sanitizeAuditSummary(value.summary);
  if (!target || !summary) return null;
  return {
    version: 1,
    completedAt: value.completedAt,
    target,
    summary,
    checks: (Array.isArray(value.checks) ? value.checks : [])
      .slice(0, 40)
      .map((check) => sanitizeAuditCheck(check))
      .filter(Boolean),
  };
}

export function auditRisks(report, limit = 4) {
  if (!report) return [];
  const deductions = (report.summary?.scoreDeductions || [])
    .filter((item) => item.deducted > 0)
    .map(({ id, title, deducted, weight, status, reason }) => ({ id, title, deducted, weight, status, reason }));
  if (deductions.length) return deductions.slice(0, limit);
  return (report.checks || [])
    .filter((check) => check.status === "fail" || check.status === "warn")
    .sort((left, right) => (left.status === right.status ? right.weight - left.weight : left.status === "fail" ? -1 : 1))
    .slice(0, limit)
    .map((check) => ({
      id: check.id,
      title: check.title,
      deducted: 0,
      weight: check.weight,
      status: check.status,
      reason: check.scoreReason || check.evidence,
    }));
}

export function auditAdvice(level) {
  return ADVICE[level] || ADVICE.idle;
}

export function createAuditExport(report) {
  return {
    tool: "APICheck",
    kind: "interface-audit",
    version: 1,
    exportedAt: new Date().toISOString(),
    note: "导出内容不含 API Key 与完整地址；模型身份未经验证。",
    report,
  };
}
