import { gatewayConfig } from "./gateway.mjs";
import { widthKey } from "./sidebar-width.js";
import { promptKey } from "./prompts.js";

// The frame is opaque. Keep the website's synchronous storage contract in
// memory and serialize writes through the local plugin service.
export async function openWorkspace(keys) {
  const params = new URLSearchParams(location.search);
  const root = document.documentElement;
  root.dataset.theme = params.get("theme") === "dark" ? "dark" : "light";
  const accent = params.get("accent");
  root.dataset.hostTheme = root.dataset.theme;
  if (/^#[\da-f]{6}$/i.test(accent)) root.style.setProperty("--host-accent", accent);

  const session = document.querySelector('meta[name="apicheck-session"]').content;
  let reconnecting, generation = 0, rebind = false;
  const changedAccounts = new Set();
  const send = (path, init = {}) => fetch(new URL(path, location.href), {
    ...init, credentials: "omit", redirect: "error",
    headers: { ...init.headers, "x-apicheck": session },
  });
  async function resume() {
    const response = await send("/api/resume",{method:"POST",signal:AbortSignal.timeout(5000)});
    if (!response.ok || !(await response.json()).ok) throw Object.assign(new Error("会话已失效，请重新打开玉衡"),{status:response.status});
    generation++;
    rebind = true;
  }
  async function request(path, init = {}) {
    const test = ["/api/audit","/api/compare","/api/fingerprint"].includes(path);
    const attempt = async () => {
      if (test && rebind) await restoreCatalog(init.signal);
      init.signal?.throwIfAborted();
      if (test && changedAccounts.size) {
        const body = JSON.parse(init.body);
        if ((body.configs || [body]).some(c=>changedAccounts.has(c.id))) {
          throw new Error("指定账号已变化，请刷新后重新选择");
        }
      }
      return send(path,init);
    };
    const current = generation;
    const response = await attempt();
    // Only this explicit rejection happens before the service starts work.
    // A dropped stream, aborted test or ambiguous network failure is never replayed.
    if (response.status === 403 && (await response.clone().json().catch(()=>null))?.code === "session_expired") {
      if (current === generation) {
        reconnecting ??= resume().finally(()=>{reconnecting=undefined;});
        await reconnecting;
      }
      init.signal?.throwIfAborted();
      return attempt();
    }
    return response;
  }
  async function restoreCatalog(signal) {
    // Rebuild the new listener's in-memory bindings without silently changing
    // the state of any pinned target that the current page still displays.
    const next = await request("/api/models",{method:"POST",body:"{}",signal});
    if (!next.ok) throw new Error("重新连接后未能读取模型，请刷新模型列表");
    const {directory} = await next.json();
    const enabled = new Map(directory.flatMap(row=>row.accounts.map(a=>[a.ref,a.enabled])));
    for (const [id,account] of accounts) {
      if (enabled.get(id)!==account.enabled) changedAccounts.add(id);
    }
    rebind = false;
  }
  const transient = error => error.name==="TypeError" || error.name==="TimeoutError" ||
    error.status===408 || error.status>=500;
  async function json(path, payload) {
    const init = payload === undefined ? {} : {
      method: "POST", body: JSON.stringify(payload), headers: { "content-type": "application/json" },
    };
    if (path === "/api/state") init.signal = AbortSignal.timeout(10000);
    const read = payload===undefined || path==="/api/models";
    for (let attempt=0; ; attempt++) {
      try {
        const response = await request(path,init);
        if (!response.ok) {
          const error = (await response.json().catch(()=>null))?.error;
          throw Object.assign(new Error(error || "本机服务未就绪"),{status:response.status});
        }
        return await response.json();
      } catch (error) {
        if (!read || !transient(error) || init.signal?.aborted || attempt>=3) throw error;
        await new Promise(resolve=>setTimeout(resolve,400 * 2 ** attempt));
      }
    }
  }

  const state = await json("/api/state");
  let catalogError = "";
  const initial = await json("/api/models", {}).catch(error => {
    catalogError = error.message;
    return { models: [] };
  });
  const saved = JSON.parse(state[keys.configs] || "[]");
  const keyFor = config => config.id.startsWith("acct-") ? config.id : config.model;
  let auditChoice = saved.find(config => config.auditChoice === true)?.id;
  const settings = new Map(saved.map(({auditChoice, ...config}) => [keyFor(config), config]));
  const byModel = new Map(), accounts = new Map(), icons = new Map();
  function applyCatalog({models, directory = [], icons:marks = {}}) {
    byModel.clear();
    accounts.clear();
    icons.clear();
    for (const entry of directory) byModel.set(entry.id,entry);
    for (const [key,value] of Object.entries(marks)) icons.set(key,value);
    return models.flatMap(model => {
      const entry = byModel.get(model);
      const base = { id:crypto.randomUUID(), name:model.split("/").at(-1).slice(0,80), ...settings.get(model), model };
      const targets = entry?.pinOnly ? [] : [base];
      for (const account of entry?.accounts || []) {
        if (!account.ref) continue;
        accounts.set(account.ref, account);
        const saved = settings.get(account.ref);
        const generated = base.name.slice(0,66) + " · #" + account.ref.slice(-6);
        const name = !saved?.name || saved.name === generated ? base.name : saved.name;
        targets.push({ ...base, ...saved, name, id:account.ref, model });
      }
      return targets;
    });
  }
  let configurations = applyCatalog(initial);
  const warn = document.getElementById("notice");
  function message(text) {
    warn.hidden = false;
    warn.textContent = text;
  }
  const savedNotice = document.createElement("div");
  savedNotice.id = "saveStatus";
  savedNotice.hidden = true;
  const status = document.createElement("span");
  status.setAttribute("role","status");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "重试";
  savedNotice.append(status,retry);
  document.body.append(savedNotice);
  let dirty = false, writing = false, retryTimer, failures = 0;
  function retrySave() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    void flush();
  }
  retry.addEventListener("click",retrySave);
  window.addEventListener("online",retrySave);
  document.addEventListener("visibilitychange",()=>{
    if (document.visibilityState === "visible" && dirty) retrySave();
  });
  window.addEventListener("pagehide",()=>{
    clearTimeout(retryTimer);
    retryTimer = undefined;
  });
  window.addEventListener("pageshow",event=>{ if (event.persisted) retrySave(); });
  async function flush() {
    if (!dirty || writing || retryTimer) return;
    writing = true;
    retry.disabled = true;
    try {
      while (dirty) {
        dirty = false;
        await json("/api/state", state);
        failures = 0;
        savedNotice.hidden = true;
      }
    } catch (error) {
      dirty = true;
      const temporary = transient(error);
      if (temporary) {
        const delay = Math.min(30000, 500 * 2 ** failures++);
        retryTimer = setTimeout(retrySave,delay);
        if (failures === 1) return;
      }
      status.textContent = temporary ? "暂未保存，正在重连本机服务" : "更改未保存 · " + error.message;
      savedNotice.hidden = false;
    } finally {
      writing = false;
      retry.disabled = false;
    }
  }
  function changed() {
    dirty = true;
    queueMicrotask(flush);
  }
  function saveSettings() {
    state[keys.configs] = JSON.stringify([...settings.values()].map(config =>
      config.id === auditChoice ? {...config, auditChoice:true} : config));
    changed();
  }
  function rememberAuditChoice(id) {
    if (id === auditChoice || !configurations.some(config => config.id === id)) return;
    auditChoice = id;
    saveSettings();
  }
  function rememberModels(configs) {
    for (const { model, name, id, wire, reasoningEffort, temperature, pricing } of configs) {
      settings.set(keyFor({id,model}), { model, name, id, wire, reasoningEffort, temperature, pricing });
    }
    saveSettings();
  }
  if (configurations.some(c => !settings.has(keyFor(c)))) rememberModels(configurations);
  const local = {
    getItem(key) {
      if (key === keys.configs) return JSON.stringify(configurations.map(c => ({
        ...c, ...gatewayConfig,
      })));
      return state[key] ?? null;
    },
    setItem(key, value) {
      if (key === keys.configs) return rememberModels(JSON.parse(value));
      if (key === keys.theme || state[key] === value || (!configurations.length && key !== widthKey && key !== promptKey)) return;
      state[key] = value;
      changed();
    },
    removeItem(key) {
      if ((!configurations.length && key !== widthKey) || !(key in state)) return;
      delete state[key];
      changed();
    },
  };
  if (!configurations.length) message(catalogError ? "读取网关模型失败 · " + catalogError : "尚无可用模型，请先在 Magpie 的「供应商」中添加模型。");
  else if (initial.accountWarning) message(initial.accountWarning);
  async function refresh() {
    const next = await json("/api/models", {});
    if (next.accountWarning && accounts.size) throw new Error("账号目录暂时不可用，已保留原列表");
    configurations = applyCatalog(next);
    changedAccounts.clear();
    rebind = false;
    if (configurations.some(c => !settings.has(keyFor(c)))) rememberModels(configurations);
    if (next.accountWarning) message(next.accountWarning);
    else warn.hidden = true;
  }
  async function exportFile(kind, report, toast) {
    try {
      const { filename } = await json("/api/export", { kind, report: { ...report, tool: "玉衡" } });
      toast("已保存到下载文件夹 · " + filename);
    } catch (error) { toast("导出失败 · " + error.message); }
  }
  function targetLabel(config) {
    const account = accounts.get(config.id);
    return account ? `${account.enabled ? "指定" : "已停用"} · ${account.label} · ${config.model}` : config.name + " · " + config.model;
  }
  return { request, json, local, refresh, exportFile, directory:byModel, icons, accounts, targetLabel,
    get auditChoice() { return auditChoice; }, rememberAuditChoice };
}

export async function copyOutput(value, toast) {
  try {
    await navigator.clipboard.writeText(value);
    toast("已复制");
  } catch {
    const dialog = document.getElementById("copyDialog");
    const text = dialog.querySelector("textarea");
    text.value = value;
    dialog.showModal();
    text.focus();
    text.select();
    if (document.execCommand("copy")) { dialog.close(); toast("已复制"); }
  }
}
