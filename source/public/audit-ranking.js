export const MAX_AUDIT_RANKINGS = 8;

function identity(entry) {
  return `${entry.baseUrl.toLowerCase()}|${entry.model.toLowerCase()}`;
}

export function normalizeAuditRanking(value, limit = MAX_AUDIT_RANKINGS) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry) => (
      typeof entry?.baseUrl === "string"
      && entry.baseUrl.trim()
      && typeof entry?.model === "string"
      && Number.isFinite(entry?.score)
      && entry.score >= 0
      && entry.score <= 100
      && Number.isFinite(Date.parse(entry?.completedAt))
    ))
    .map((entry) => ({
      baseUrl: entry.baseUrl.trim(),
      model: entry.model.trim(),
      score: entry.score,
      completedAt: entry.completedAt,
    }))
    .sort((left, right) => right.score - left.score || Date.parse(right.completedAt) - Date.parse(left.completedAt))
    .slice(0, limit);
}

export function upsertAuditRanking(value, entry, limit = MAX_AUDIT_RANKINGS) {
  const nextEntry = normalizeAuditRanking([entry], 1)[0];
  const current = normalizeAuditRanking(value, limit);
  if (!nextEntry) return current;
  const nextIdentity = identity(nextEntry);
  return normalizeAuditRanking(
    [...current.filter((item) => identity(item) !== nextIdentity), nextEntry],
    limit,
  );
}
