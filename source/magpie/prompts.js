import { BENCHMARK, SVG_BENCHMARK, BENCHMARKS, judgeResult, summarizeResults, createBenchmarkExport } from "../public/benchmark.js";
import { createHistoryEntry, historyHost } from "../public/answer-history.js";

export const promptKey = "apicheck.prompts.v1";
export const maxPromptLength = 32000;

export function cleanPrompt(text) {
  if (typeof text !== "string" || !text.trim()) throw new Error("请输入提示词");
  if (text.trim().length > maxPromptLength) throw new Error("提示词不能超过 32,000 个字符");
  return text.trim();
}

export function validatePrompts(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("提示词设置无效");
  for (const [id,entry] of Object.entries(value)) {
    if (!BENCHMARKS.some(task => task.id === id) || !/^[a-f0-9-]{36}$/.test(entry?.revision)
        || Object.keys(entry).some(k => !["revision","text"].includes(k))) throw new Error("提示词设置无效");
    cleanPrompt(entry.text);
  }
  return value;
}

// The tab is the identity. Even identical prompts may be used in both tabs.
export function createTasks(local) {
  const overrides = validatePrompts(JSON.parse(local.getItem(promptKey) || "{}"));
  return BENCHMARKS.map(base => ({
    id:base.id, name:base.name, original:base.prompt,
    get prompt() { return overrides[base.id]?.text ?? base.prompt; },
    get custom() { return this.prompt !== base.prompt; },
    get historyId() { return overrides[base.id]?.revision ?? base.id; },
    setPrompt(value) {
      const text = cleanPrompt(value);
      if (text === this.prompt) return false;
      if (text === base.prompt) delete overrides[base.id];
      else overrides[base.id] = { text, revision:crypto.randomUUID() };
      local.setItem(promptKey, JSON.stringify(overrides));
      return true;
    },
  }));
}

export function resolveTask(body) {
  const text = cleanPrompt(body.prompt);
  // Older plugin pages sent only the exact built-in prompt.
  const task = BENCHMARKS.find(item => body.benchmark === undefined ? item.prompt === text : item.id === body.benchmark);
  if (!task) throw new Error("请选择糖果或鹈鹕测试");
  return task;
}

export function taskVerdict(result, task) {
  if (task.id === SVG_BENCHMARK.id) return judgeResult(result, SVG_BENCHMARK.prompt);
  if (task.prompt !== BENCHMARK.prompt && !result?.pending && !result?.loading && !result?.error && !result?.notice && result?.text?.trim()) {
    return { state:"unscored", label:"需核对" };
  }
  return judgeResult(result, BENCHMARK.prompt);
}

export function taskSummary(results, task) {
  if (!task.custom) return summarizeResults(results,task.prompt);
  // A custom question has no built-in answer key.
  const summary = summarizeResults(results,task.prompt);
  summary.correct = summary.incorrect = 0;
  summary.errors = results.filter(r => ["empty","error"].includes(taskVerdict(r,task).state)).length;
  summary.unscored = summary.completed - summary.errors;
  return summary;
}

export function taskHistoryEntry(result, config, task) {
  if (!task.custom) return createHistoryEntry(result,config,{prompt:task.prompt});
  if (!config) return null;
  const verdict = taskVerdict(result,task);
  return {at:Date.now(),benchmark:task.historyId,model:config.model,effort:config.reasoningEffort,
    host:historyHost(config.baseUrl),state:verdict.state,totalMs:result.totalMs,
    note:result.notice || result.error,answer:result.text?.slice(0,40)};
}

export function taskExport(shown, task) {
  const report = createBenchmarkExport(shown,task.prompt);
  if (task.custom) {
    report.benchmark = task.id;
    report.custom = true;
    report.expectedAnswer = null;
    report.results.forEach((row,i) => { row.verdict = taskVerdict(shown[i],task).state; });
  }
  return report;
}
