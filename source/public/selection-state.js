export function resolveSelectedIds(configs, savedSelection) {
  const availableIds = new Set(configs.map((config) => config.id));
  if (Array.isArray(savedSelection)) {
    return new Set(savedSelection.filter((id) => availableIds.has(id)));
  }
  return new Set(configs.filter((config) => config.apiKey).map((config) => config.id));
}

export function limitSelectedIds(configs, selectedIds, maxCount = 8) {
  const limit = Number.isFinite(maxCount) ? Math.max(0, Math.floor(maxCount)) : Infinity;
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  return new Set(configs
    .filter((config) => selected.has(config.id))
    .slice(0, limit)
    .map((config) => config.id));
}
