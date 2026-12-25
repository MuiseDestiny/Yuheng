// Compare the requested model on its gateway route, never a display alias
// or the opaque identifier of a selected account.
export function requestedCandidate(model, candidates = []) {
  const name = model?.split("/").at(-1).trim().toLowerCase();
  if (!name) return;
  return candidates.find(entry => [entry.model, entry.name].some(value => value?.toLowerCase() === name));
}

export function fingerprintTone(result) {
  const [first, second] = result.candidates || [];
  if (result.decision !== "scored" || result.used !== 3 || !Number.isFinite(first?.probability)
      || !Number.isFinite(second?.probability) || first.probability - second.probability < 0.01) return "neutral";
  const requested = requestedCandidate(result.model, result.candidates);
  if (!requested) return "neutral";
  return requested === first ? "match" : "mismatch";
}
