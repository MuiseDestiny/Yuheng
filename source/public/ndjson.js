export async function readComparisonStream(response, onEvent, { isActive = () => true, signal } = {}) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${response.status}`);
  }
  if (!response.body) throw new Error("服务器没有返回数据流");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let complete = false;
  const cancelled = () => signal?.aborted || !isActive();
  const consume = (line) => {
    if (!line.trim() || cancelled()) return;
    const event = JSON.parse(line);
    if (!event || typeof event !== "object" || Array.isArray(event)) throw new Error("服务器返回了无效的流事件");
    if (event.type === "error") throw new Error(String(event.message || "测试失败"));
    if (event.type === "complete") complete = true;
    onEvent(event);
  };
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    while (!cancelled()) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) consume(line);
      if (buffer.length > 4 * 1024 * 1024) throw new Error("服务器流事件过大");
    }
    if (cancelled()) return false;
    buffer += decoder.decode();
    if (buffer.trim()) consume(buffer);
    if (!complete) throw new Error("未收到完成信号，已保留收到的内容");
    return true;
  } finally {
    signal?.removeEventListener("abort", abort);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
