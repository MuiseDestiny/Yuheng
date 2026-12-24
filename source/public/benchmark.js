import { normalizePricing } from "./usage-metrics.js";
import { extractSvgOutput } from "./svg-output.js";

export const BENCHMARK = Object.freeze({
  id: "candy-pairing-v1",
  name: "糖果配对",
  answer: "21",
  prompt: `不使用任何外部工具回答以下问题：
在一个黑色的袋子里放有三种口味的糖果，每种糖果有两种不同的形状（圆形和五角星形，不同的形状靠手感可以分辨）。现已知不同口味的糖和不同形状的数量统计如下表。参赛者需要在活动前决定摸出的糖果数目，那么，最少取出多少个糖果才能保证手中同时拥有不同形状的苹果味和桃子味的糖？（同时手中有圆形苹果味匹配五角星桃子味糖果，或者有圆形桃子味匹配五角星苹果味糖果都满足要求）
           苹果味  桃子味  西瓜味
圆形          7      9      8
五角星形      7      6      4
直接回答答案，不要列出分析过程，答案是：`,
});

export const MAX_MODELS = 8;

export const SVG_BENCHMARK = Object.freeze({
  id: "pelican-bicycle-svg-v1",
  name: "鹈鹕骑自行车",
  answer: null,
  prompt: `请用 SVG 绘制一只正在骑自行车的鹈鹕。
要求：鹈鹕应有明显的长嘴和喉囊，身体坐在车座上，翅膀扶着车把，脚踩踏板；自行车应有两个车轮、车架、车把和踏板，整体姿态自然，构图完整且美观。
不使用任何外部工具。仅返回一个完整、可独立渲染的 <svg> 元素，包含 xmlns 和 viewBox。所有图形均使用 SVG 矢量元素绘制，不要使用外部资源、图片、脚本或 foreignObject，不要返回 Markdown 代码围栏或解释文字。`,
});

export const BENCHMARKS = Object.freeze([BENCHMARK, SVG_BENCHMARK]);

export function benchmarkForPrompt(prompt) {
  return BENCHMARKS.find((benchmark) => benchmark.prompt.trim() === String(prompt).trim()) || null;
}

export function normalizeAnswer(value) {
  let text = String(value ?? "").normalize("NFKC").trim();
  // This benchmark deliberately accepts any answer body containing the reference.
  if (text.includes(BENCHMARK.answer)) return BENCHMARK.answer;
  text = text.replace(/^```(?:text|plaintext)?\s*\n?([\s\S]*?)\n?```$/i, "$1").trim();
  text = text.replace(/\*\*|__/g, "").trim();
  const match = text.match(/^(?:(?:正确)?答案(?:是|为)?\s*[：:]?\s*)?(?:最少(?:需要)?(?:取出|摸出)?\s*)?(\d+|二十一)(?:\s*(?:个|颗)(?:糖果|糖)?)?\s*[。.!！]?$/u);
  if (!match) return null;
  return match[1] === "二十一" ? "21" : match[1];
}

export function judgeResult(result, prompt = BENCHMARK.prompt) {
  if (result?.pending) return { state: "pending", label: "待测试" };
  if (result?.loading) return { state: "running", label: "测试中" };
  if (result?.error || result?.notice) return { state: "error", label: "未完成" };
  const benchmark = benchmarkForPrompt(prompt);
  if (!benchmark) return { state: "previous", label: "其他题目" };
  if (!String(result?.text ?? "").trim()) return { state: "empty", label: "无答案" };
  if (result.conversation === true) return { state: "unscored", label: "对话探测" };
  if (benchmark.id === SVG_BENCHMARK.id) return { state: "unscored", label: extractSvgOutput(result.text) ? "需核对" : "无完整 SVG" };
  const answer = normalizeAnswer(result.text);
  if (answer === BENCHMARK.answer) return { state: "correct", label: "正确", answer };
  if (answer !== null) return { state: "incorrect", label: "错误", answer };
  return { state: "unscored", label: "需核对" };
}

export function summarizeResults(results, prompt = BENCHMARK.prompt) {
  const summary = { total: 0, completed: 0, correct: 0, incorrect: 0, errors: 0, unscored: 0 };
  for (const result of results) {
    const verdict = judgeResult(result, prompt);
    summary.total += 1;
    if (!["pending", "running"].includes(verdict.state)) summary.completed += 1;
    if (verdict.state === "correct") summary.correct += 1;
    if (verdict.state === "incorrect") summary.incorrect += 1;
    if (["error", "empty"].includes(verdict.state)) summary.errors += 1;
    if (["unscored", "previous"].includes(verdict.state)) summary.unscored += 1;
  }
  return summary;
}

export function resultTokenCount(usage = {}) {
  const total = usage.total_tokens ?? usage.totalTokens;
  if (Number.isFinite(total) && total >= 0) return total;
  const input = usage.input_tokens ?? usage.prompt_tokens ?? usage.inputTokens;
  const output = usage.output_tokens ?? usage.completion_tokens ?? usage.outputTokens;
  if (Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0) return input + output;
  return null;
}

export function normalizeSavedConfigs(value) {
  if (!Array.isArray(value)) return [];
  const usedIds = new Set();
  const wires = new Set(["auto", "responses", "chat-completions", "anthropic", "gemini"]);
  const efforts = new Set(["default", "none", "low", "medium", "high", "xhigh"]);
  return value.flatMap((config) => {
    if (!config || typeof config !== "object" || !String(config.id || "").trim()) return [];
    const id = String(config.id).slice(0, 80);
    if (usedIds.has(id)) return [];
    usedIds.add(id);
    const temperature = config.temperature === "" || config.temperature == null ? null : Number(config.temperature);
    return [{
      id,
      name: String(config.name || "未命名模型").slice(0, 80),
      baseUrl: String(config.baseUrl || ""),
      apiKey: String(config.apiKey || ""),
      model: String(config.model || ""),
      wire: wires.has(config.wire) ? config.wire : "auto",
      reasoningEffort: efforts.has(config.reasoningEffort) ? config.reasoningEffort : "default",
      temperature: Number.isFinite(temperature) && temperature >= 0 && temperature <= 2 ? temperature : null,
      pricing: normalizePricing(config.pricing),
    }];
  });
}

export function createBenchmarkExport(results, prompt = BENCHMARK.prompt, generatedAt = new Date().toISOString()) {
  const benchmark = benchmarkForPrompt(prompt);
  return {
    benchmark: benchmark?.id ?? null,
    expectedAnswer: benchmark?.answer ?? null,
    prompt,
    generatedAt,
    results: results.map((result) => ({
      id: result.id,
      name: result.name,
      model: result.model,
      text: result.text || "",
      reasoningText: result.reasoningText || result.thinking || "",
      usage: result.usage || {},
      wire: result.wire || null,
      firstTokenMs: Number.isFinite(result.firstTokenMs) && result.firstTokenMs >= 0 ? result.firstTokenMs : null,
      totalMs: result.totalMs || 0,
      error: result.error || null,
      notice: result.notice || null,
      pricing: normalizePricing(result.pricing),
      cost: result.cost ? { usd: result.cost.usd ?? null, savingsUsd: result.cost.savingsUsd ?? null, complete: result.cost.complete === true, cachedPriceKnown: result.cost.cachedPriceKnown === true } : null,
      cacheProbe: result.cacheProbe === true,
      conversation: result.conversation === true,
      round: Number.isInteger(result.round) ? result.round : null,
      experimentId: typeof result.experimentId === "string" ? result.experimentId : null,
      verdict: judgeResult(result, prompt).state,
    })),
  };
}
