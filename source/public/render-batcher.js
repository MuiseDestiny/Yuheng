export function createRenderBatcher(render, options = {}) {
  const delay = options.delay ?? 80;
  const schedule = options.schedule ?? ((callback, milliseconds) => setTimeout(callback, milliseconds));
  const cancel = options.cancel ?? ((timer) => clearTimeout(timer));
  const pendingIds = new Set();
  let timer = null;

  const drain = () => {
    timer = null;
    if (!pendingIds.size) return;
    const ids = [...pendingIds];
    pendingIds.clear();
    render(ids);
  };

  return {
    queue(id) {
      if (id === null || id === undefined) return;
      pendingIds.add(id);
      if (timer === null) timer = schedule(drain, delay);
    },
    flush() {
      if (timer !== null) cancel(timer);
      drain();
    },
    clear() {
      if (timer !== null) cancel(timer);
      timer = null;
      pendingIds.clear();
    },
  };
}
