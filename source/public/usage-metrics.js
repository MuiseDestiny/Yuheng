const MILLION = 1_000_000;
const USAGE_FIELDS = ["inputTokens", "outputTokens", "totalTokens", "cachedInputTokens", "reasoningTokens"];
const DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function record(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function own(value, key) {
  const source = record(value);
  return Object.hasOwn(source, key) ? source[key] : undefined;
}

function price(value) {
  const number = typeof value === "string" && DECIMAL.test(value.trim()) ? Number(value.trim()) : value;
  return typeof number === "number" && Number.isFinite(number) && number >= 0 && number <= MILLION ? (number === 0 ? 0 : number) : null;
}

function count(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? (value === 0 ? 0 : value) : null;
}

function counter(...values) {
  const present = values.filter((value) => value !== null && value !== undefined);
  if (!present.length) return null;
  const first = count(present[0]);
  return first !== null && present.every((value) => count(value) === first) ? first : null;
}

/**
 * Normalize USD-per-million-token rates to { input, output, cachedInput }.
 * Numbers and nonblank decimal form values are accepted; unknown/invalid rates
 * stay null. Explicit zero is a known free rate. Rates are bounded to 1,000,000.
 */
export function normalizePricing(value) {
  return Object.fromEntries(["input", "output", "cachedInput"].map((key) => [key, price(own(value, key))]));
}

/**
 * Read normalized or OpenAI usage as five nullable, nonnegative safe integers:
 * { inputTokens, outputTokens, totalTokens, cachedInputTokens, reasoningTokens }.
 * Missing totals are not invented. Conflicting/invalid aliases remain unknown.
 * Cached input and reasoning are subsets, never extra input/output tokens.
 */
export function readUsage(usage = {}) {
  const inputTokens = counter(own(usage, "inputTokens"), own(usage, "input_tokens"), own(usage, "prompt_tokens"));
  const outputTokens = counter(own(usage, "outputTokens"), own(usage, "output_tokens"), own(usage, "completion_tokens"));
  const totalTokens = counter(own(usage, "totalTokens"), own(usage, "total_tokens"));
  let cachedInputTokens = counter(
    own(usage, "cachedInputTokens"),
    own(own(usage, "input_tokens_details"), "cached_tokens"),
    own(own(usage, "prompt_tokens_details"), "cached_tokens"),
  );
  let reasoningTokens = counter(
    own(usage, "reasoningTokens"),
    own(own(usage, "output_tokens_details"), "reasoning_tokens"),
    own(own(usage, "completion_tokens_details"), "reasoning_tokens"),
  );
  if (cachedInputTokens !== null && inputTokens !== null && cachedInputTokens > inputTokens) cachedInputTokens = null;
  if (reasoningTokens !== null && outputTokens !== null && reasoningTokens > outputTokens) reasoningTokens = null;
  return { inputTokens, outputTokens, totalTokens, cachedInputTokens, reasoningTokens };
}

/**
 * Return { usd, savingsUsd, complete, cachedPriceKnown } without rounding.
 * Both input/output counters and rates are required, even for zero usage.
 * Positive cached usage with no cache rate uses the normal input price as a
 * baseline estimate and is incomplete. Missing cache usage is incomplete unless
 * input is zero or the known input/cache rates match, and claims no savings.
 * Reasoning is already included in output usage and is never billed twice.
 */
export function estimateCost(usage, pricing) {
  const { inputTokens, outputTokens, cachedInputTokens } = readUsage(usage);
  const rates = normalizePricing(pricing);
  const cachedPriceKnown = rates.cachedInput !== null;
  if (inputTokens === null || outputTokens === null || rates.input === null || rates.output === null) {
    return { usd: null, savingsUsd: null, complete: false, cachedPriceKnown };
  }
  const baseline = (inputTokens * rates.input + outputTokens * rates.output) / MILLION;
  const hasCachedInput = cachedInputTokens !== null && cachedInputTokens > 0;
  const savingsUsd = cachedInputTokens === 0 ? 0 : hasCachedInput && cachedPriceKnown
    ? cachedInputTokens * (rates.input - rates.cachedInput) / MILLION
    : null;
  const usd = hasCachedInput && cachedPriceKnown
    ? ((inputTokens - cachedInputTokens) * rates.input + cachedInputTokens * rates.cachedInput + outputTokens * rates.output) / MILLION
    : baseline;
  const cacheSplitKnown = cachedInputTokens === null
    ? inputTokens === 0 || (cachedPriceKnown && rates.cachedInput === rates.input)
    : cachedInputTokens === 0 || cachedPriceKnown;
  const complete = cacheSplitKnown && (!Object.hasOwn(record(usage), "cacheCreationInputTokens") || own(usage, "cacheCreationInputTokens") === 0);
  return { usd, savingsUsd, complete, cachedPriceKnown };
}

function accumulator(integer = false) {
  return { value: 0, known: 0, overflow: false, integer };
}

function add(sum, value) {
  if (value === null) return;
  sum.known += 1;
  const next = sum.value + value;
  if (!Number.isFinite(next) || (sum.integer && !Number.isSafeInteger(next))) sum.overflow = true;
  else sum.value = next;
}

function total(sum) {
  return sum.known && !sum.overflow ? sum.value : null;
}

function money(value, signed = false) {
  return typeof value === "number" && Number.isFinite(value) && (signed || value >= 0) ? (value === 0 ? 0 : value) : null;
}

/**
 * Aggregate the supplied rows without filtering or repricing stored cost snapshots.
 * The caller selects completed rows. Unknown sums stay null; numeric sums may have
 * partial coverage, reported as row counts in coverage (not token percentages).
 *
 * Shape: { results, inputTokens, outputTokens, totalTokens, cachedInputTokens,
 * reasoningTokens, cacheInputTokens, cacheFraction, usd, savingsUsd,
 * coverage: { inputTokens, outputTokens, totalTokens, cachedInputTokens,
 * reasoningTokens, cache, costs, savings }, unknownCosts }.
 *
 * cacheFraction is token-weighted across only rows with both known cached/input
 * counts; cacheInputTokens is that matched denominator. A zero denominator has
 * no fraction. Signed savings retain a surcharge when a cache rate is higher.
 */
export function summarizeUsage(results) {
  const rows = Array.isArray(results) ? results : [];
  const tokens = Object.fromEntries(USAGE_FIELDS.map((key) => [key, accumulator(true)]));
  const cacheInput = accumulator(true);
  const cacheHits = accumulator(true);
  const costs = accumulator();
  const savings = accumulator();
  for (const result of rows) {
    const usage = readUsage(own(result, "usage"));
    for (const key of USAGE_FIELDS) add(tokens[key], usage[key]);
    if (usage.inputTokens !== null && usage.cachedInputTokens !== null) {
      add(cacheInput, usage.inputTokens);
      add(cacheHits, usage.cachedInputTokens);
    }
    const snapshot = own(result, "cost");
    const usd = money(own(snapshot, "usd"));
    add(costs, usd);
    if (usd !== null) add(savings, money(own(snapshot, "savingsUsd"), true));
  }
  const cacheInputTokens = total(cacheInput);
  const cached = total(cacheHits);
  return {
    results: rows.length,
    ...Object.fromEntries(USAGE_FIELDS.map((key) => [key, total(tokens[key])])),
    cacheInputTokens,
    cacheFraction: cacheInputTokens !== null && cacheInputTokens > 0 && cached !== null ? cached / cacheInputTokens : null,
    usd: total(costs),
    savingsUsd: total(savings),
    coverage: {
      ...Object.fromEntries(USAGE_FIELDS.map((key) => [key, tokens[key].known])),
      cache: cacheInput.known,
      costs: costs.known,
      savings: savings.known,
    },
    unknownCosts: rows.length - costs.known,
  };
}
