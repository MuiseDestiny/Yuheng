import { computeSummary } from "../src/core.mjs";
import { AUDIT_CHECKS } from "../public/audit-view.js";

// On loopback Magpie uses the key to name the calling agent. Only an
// upstream-facing client could assess the supplier's credential boundary.
// https://github.com/yetone/magpie/blob/main/docs/integrating.md
const scope = "本机 Key 用于标记调用方，供应商鉴权由 Magpie 管理。";
export function localCheck(check) {
  if (check.id !== "auth-boundary") return check;
  const http = /^HTTP \d{3}/.exec(check.evidence)?.[0];
  return { ...check, title:"本机网关鉴权", description:scope, weight:0, risk:0,
    status:check.status === "skip" ? "skip" : "info", quality:null, scoreReason:null,
    evidence:http ? http + " · 仅反映本机网关行为，不参与评分" : check.evidence,
    details:[scope], verification:check.status === "skip" ? "not-run" : "negative-test" };
}

export function gatewayReport(report) {
  if (!report?.checks?.some(c => c.id === "auth-boundary" && c.weight > 0)) return report;
  const checks = report.checks.map(localCheck);
  const summary = computeSummary(checks);
  // Keep the original points on each check. Normalize only the final grade,
  // including missed checks in the denominator just like the web workbench.
  if (summary.totalScoreWeight > 0) {
    summary.overallScore = computeSummary(checks.map(c => ({
      ...c, weight:c.weight * 100 / summary.totalScoreWeight,
    }))).overallScore;
  }
  return { ...report, summary, checks };
}

export function gatewayEvent(event) {
  if (event.type === "check") return { ...event, check:localCheck(event.check) };
  if (event.type === "complete") return gatewayReport(event);
  return event;
}

export const gatewayChecks = AUDIT_CHECKS.map(item => item.id === "auth-boundary"
  ? {...item,title:"本机网关鉴权",weight:0,description:scope} : item);

export function coverageNote(report, original) {
  const s = report.summary;
  const old = original !== report ? " · 旧版 " + original.summary.overallScore + " 分" : "";
  return "适用项 " + s.rawOverallScore + " / " + s.totalScoreWeight + " · 覆盖 " + s.scoreCoverage + "%" + old;
}
