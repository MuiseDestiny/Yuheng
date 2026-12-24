const BATCH_FIELDS = ["model", "reasoningEffort", "temperature", "wire"];

export function applyBatchConfigUpdates(configs, selectedIds, updates) {
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  return configs.map((config) => {
    if (!selected.has(config.id)) return config;
    let changed = false;
    const next = { ...config };
    BATCH_FIELDS.forEach((field) => {
      if (!Object.prototype.hasOwnProperty.call(updates, field) || next[field] === updates[field]) return;
      next[field] = updates[field];
      changed = true;
    });
    return changed ? next : config;
  });
}
