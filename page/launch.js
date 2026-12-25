(() => {
  const status = document.querySelector('[role="status"]');
  const retry = document.querySelector("main a");
  retry.hidden = true;
  let timer, closed = false;
  window.addEventListener("pagehide", () => {
    closed = true;
    clearTimeout(timer);
  }, {once:true});

  function failed(message) {
    clearTimeout(timer);
    status.textContent = message;
    retry.hidden = false;
  }

  // Magpie disallows fetch in the entry frame. WebKit can leave this document
  // in place when a cold local service refuses the first navigation.
  function openService(url, attempt = 0) {
    if (closed) return;
    if (attempt === 3) {
      failed("玉衡本机服务未响应，请重新连接。");
      return;
    }
    if (attempt) status.textContent = "正在重新连接玉衡本机服务…";
    timer = setTimeout(() => openService(url, attempt + 1), 1500 * (attempt + 1));
    try {
      location.replace(url.href);
    } catch {
      failed("无法打开玉衡本机服务，请重新连接。");
    }
  }

  async function connect() {
    if (!window.magpie?.ready) {
      failed("Magpie 页面组件加载失败，请重新连接。");
      return;
    }
    try {
      const theme = await window.magpie.ready;
      clearTimeout(timer);
      retry.hidden = true;
      status.textContent = "正在连接玉衡本机服务…";
      const url = new URL(window.magpie.service || "http://127.0.0.1:4397/", location.href);
      if (url.hostname === "localhost" && url.port === "4397") url.hostname = "127.0.0.1";
      url.searchParams.set("theme", theme.dark ? "dark" : "light");
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--magpie-accent").trim();
      if (/^#[\da-f]{6}$/i.test(accent)) url.searchParams.set("accent", accent);
      openService(url);
    } catch {
      failed("未能连接 Magpie，请重新连接。");
    }
  }

  timer = setTimeout(() => failed("等待 Magpie 响应超时，请重新连接。"), 6000);
  if (window.magpie) void connect();
  else window.addEventListener("load", connect, {once:true});
})();
