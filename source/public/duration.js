/**
 * Format an elapsed duration for people rather than machines.
 * Keep seconds visible below an hour so API comparisons remain easy to scan.
 */
export function formatDuration(milliseconds) {
  const value = Number(milliseconds);
  const ms = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  if (ms < 1000) return ms === 0 ? "0秒" : "不到1秒";

  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}秒`;

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return remainingSeconds ? `${minutes}分钟${remainingSeconds}秒` : `${minutes}分钟`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}小时${remainingMinutes}分钟` : `${hours}小时`;
}

export function formatFirstTokenDelay(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return "—";
  const ms = Math.round(milliseconds);
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`;
}
