import { runComparison } from "../src/compare.mjs";
import { resultTokenCount } from "../public/benchmark.js";
import { gradeAnswer } from "./intelligence.js";

// Parallel across routes, serial within each route. Never send the solution or other answers.
export async function runIntelligence({configs,questions},emit,request,signal) {
  emit({type:"start",questions});
  const timedRequest = (url,options) => request(url,{...options,timeoutMs:180000});
  await Promise.all(configs.map(async config=>{
    for (const [index,question] of questions.entries()) {
      if (signal.aborted) return;
      const id = config.id;
      let response;
      await runComparison({configs:[config],prompt:question.prompt},event=>{
        if (signal.aborted || event.type !== "result") return;
        const {text,usage,totalMs,wire,error} = event.result;
        response = {ms:totalMs,tokens:resultTokenCount(usage),wire};
        if (error) response.error = error;
        else {
          response.correct = gradeAnswer(question,text);
          response.text = text.slice(0,2048);
          if (text.length > 2048) response.truncated = true;
        }
      },timedRequest,signal);
      if (response && !signal.aborted) await emit({type:"answer",id,index,response});
    }
  }));
  if (!signal.aborted) emit({type:"complete"});
}
