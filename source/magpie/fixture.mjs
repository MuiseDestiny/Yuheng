// Synthetic transport fixture only. It exercises the real reference scorer,
// without asserting that this artificial sequence identifies a model.
export function numericFixture() {
  let seed = 179;
  return Array.from({length:300}, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    return 1 + Math.floor(seed / 2147483647 * 135) + (i % 2 ? 200 : 0);
  }).join(",");
}
