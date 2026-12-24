import { readUsage } from "../public/usage-metrics.js";

// Magpie times answer tokens after first text, excluding reported reasoning.
// A burst or buffered reply only supports an end-to-end average.
export function outputSpeed(result) {
  const { totalMs, firstTokenMs } = result;
  const { outputTokens, reasoningTokens } = readUsage(result.usage);
  const answer = outputTokens - (reasoningTokens || 0);
  if (result.loading || result.pending || result.error || result.notice || !(outputTokens > 0)
      || !result.text?.trim() || !Number.isFinite(totalMs) || totalMs < 100 || answer <= 0) return null;
  const streamed = Number.isFinite(firstTokenMs) && firstTokenMs >= 0 && totalMs - firstTokenMs >= 100
    && answer * 1000 / (totalMs - firstTokenMs) < 10000;
  const ms = streamed ? totalMs - firstTokenMs : totalMs;
  const speed = answer * 1000 / ms;
  const rate = speed < 0.1 ? "<0.1" : speed < 10 ? speed.toFixed(1) : String(Math.round(speed));
  return {
    metric:streamed ? "输出速率" : "全程均速",
    value:rate + " token/秒",
    label:(streamed ? "输出 " : "全程均速 ") + rate + " token/秒",
    title:"输出 " + answer + " token ÷ " + (streamed ? "首字后的耗时 " : "请求总耗时 ") + ms + " ms"
      + (reasoningTokens ? " · 已排除 " + reasoningTokens + " 个推理 token" : ""),
  };
}
