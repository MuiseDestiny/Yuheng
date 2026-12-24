(async () => {
  const theme = await window.magpie.ready;
  const url = new URL(window.magpie.service || "http://127.0.0.1:4397/", location.href);
  url.searchParams.set("theme", theme.dark ? "dark" : "light");
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--magpie-accent").trim();
  if (/^#[\da-f]{6}$/i.test(accent)) url.searchParams.set("accent", accent);
  location.replace(url.href);
})().catch(() => {
  document.querySelector("p").textContent = "未能连接 Magpie，请重新打开玉衡。";
  const retry = document.querySelector("button");
  retry.hidden = false;
  retry.onclick = () => location.reload();
});
