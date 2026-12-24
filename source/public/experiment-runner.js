export const TEST_ROUNDS = Object.freeze([1, 3, 5, 10]);

export function normalizeTestRounds(value) {
  const rounds = Number(value);
  return TEST_ROUNDS.includes(rounds) ? rounds : 1;
}

/** Rounds are sequential; an abort prevents queued rounds from starting. */
export async function runRepeatedTests({ rounds = 1, intervalMs = 0, signal, runRound, onRound = () => {}, onWait = () => {} }) {
  const count = normalizeTestRounds(rounds);
  let completed = 0;
  for (let round = 1; round <= count; round += 1) {
    if (signal?.aborted) break;
    onRound(round, count);
    const succeeded = await runRound(round, count);
    if (signal?.aborted || succeeded === false) break;
    completed += 1;
    if (round < count && intervalMs > 0 && !signal?.aborted) {
      onWait(round, count);
      await waitForNextRound(Math.min(30_000, intervalMs), signal);
    }
  }
  return { completed, total: count, stopped: Boolean(signal?.aborted) };
}

export function waitForNextRound(milliseconds, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => { clearTimeout(timer); signal?.removeEventListener("abort", finish); resolve(); };
    const timer = setTimeout(finish, milliseconds);
    signal?.addEventListener("abort", finish, { once: true });
  });
}
