export function createRunCoordinator() {
  let batchRun = null;
  const singleRuns = new Map();

  function isActive(run) {
    if (!run) return false;
    return run.kind === "batch"
      ? batchRun === run
      : singleRuns.get(run.targetId) === run;
  }

  return {
    startBatch(controller, startedAt = Date.now()) {
      if (batchRun || singleRuns.size) return null;
      batchRun = { kind: "batch", controller, startedAt, shadowedIds: new Set() };
      return batchRun;
    },

    startSingle(targetId, controller, startedAt = Date.now()) {
      if (!targetId || singleRuns.has(targetId)) return null;
      const run = { kind: "single", targetId, controller, startedAt };
      singleRuns.set(targetId, run);
      batchRun?.shadowedIds.add(targetId);
      return run;
    },

    isActive,

    acceptsResult(run, resultId) {
      if (!isActive(run)) return false;
      if (run.kind === "single") return run.targetId === resultId;
      return !run.shadowedIds.has(resultId);
    },

    finish(run) {
      if (!isActive(run)) return false;
      if (run.kind === "batch") batchRun = null;
      else singleRuns.delete(run.targetId);
      return true;
    },

    stopAll() {
      const runs = batchRun ? [batchRun, ...singleRuns.values()] : [...singleRuns.values()];
      batchRun = null;
      singleRuns.clear();
      return runs;
    },

    hasActive() {
      return Boolean(batchRun || singleRuns.size);
    },

    hasBatch() {
      return Boolean(batchRun);
    },

    singleCount() {
      return singleRuns.size;
    },

    getSingle(targetId) {
      return singleRuns.get(targetId) || null;
    },

    startedAtFor(resultId) {
      return singleRuns.get(resultId)?.startedAt
        ?? (batchRun && !batchRun.shadowedIds.has(resultId) ? batchRun.startedAt : 0);
    },
  };
}
