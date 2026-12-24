import { createHash } from "node:crypto";
import { getModelList } from "../src/audit.mjs";
import { accountsPath, gatewayConfig } from "./gateway.mjs";

// Only sanitized labels and opaque target IDs leave the service.
function safeLabel(value) {
  if (typeof value !== "string") return "";
  const label = value.trim();
  if (!label || label.length > 96 || /[\x00-\x1f]|(?:sk-|bearer\s|local-|https?:\/\/)|[a-z\d_-]{24,}/i.test(label)) return "";
  if (label.includes("@")) {
    const email = label.match(/^([^\s@]+)@([\w.-]+)$/);
    if (!email) return "";
    const local = email[1];
    return local.slice(0, 1) + "•••" + (local.length > 4 ? local.slice(-2) : "") + "@" + email[2];
  }
  return label.replace(/\d{7,}/g, digits => "••••" + digits.slice(-4));
}

function accountName(row) {
  // The gateway itself supplies this masked display form. Never derive one
  // from the opaque ID, routing pin or a raw key.
  if (row.kind === "key" && /^sk-[a-z0-9_-](?:…|\.{3})[a-z0-9_-]{4}$/i.test(row.label)
      && row.label !== row.id && row.label !== row.pin) return row.label;
  const label = safeLabel(row.label);
  if (label && label !== row.pin && (row.kind !== "key" || label !== row.id)) return label;
  const kind = row.kind === "key" ? "密钥" : "订阅账号";
  if (typeof row.id !== "string" || !row.id) return kind;
  // Use the gateway's opaque ID, never a credential or a fragment of one.
  const tag = createHash("sha256").update(JSON.stringify([row.provider, row.kind, row.id])).digest("hex").slice(0, 6);
  return `${kind} #${tag.toUpperCase()}`;
}

function accountIndex(rows, models, bindings) {
  const index = new Map();
  const active = new Set(models);
  for (const row of rows) {
    if (typeof row?.on !== "boolean" || !["key", "account"].includes(row.kind) || !Array.isArray(row.models)) continue;
    const provider = row.provider;
    if (typeof provider !== "string" || !provider || provider.includes("/") || ["auto","group"].includes(provider)) continue;
    const label = accountName(row);
    for (const model of new Set(row.models)) {
      if (typeof model !== "string" || !model.trim() || /[\r\n]/.test(model)) continue;
      const id = active.has(provider + "/" + model) || !model.startsWith(provider + "/") ? provider + "/" + model : model;
      if (id.length > 160 || (!active.has(id) && row.on)) continue;
      const routable = typeof row.pin === "string" && row.pin.length > 0 && row.pin.length <= 1024 && !/[\r\n]/.test(row.pin);
      const identity = row.id || row.pin;
      const ref = routable && identity ? "acct-" + createHash("sha256")
        .update(JSON.stringify([id, row.kind, identity])).digest("hex").slice(0,24) : null;
      if (ref) {
        if (bindings.has(ref) && bindings.get(ref).pin !== row.pin) throw new Error("网关账号标识重复，请刷新");
        bindings.set(ref, { model:id, pin:row.pin, enabled:row.on });
      }
      if (!active.has(id) && !ref) continue;
      if (!index.has(id)) index.set(id, new Map());
      index.get(id).set(ref || row, { label, ref, enabled:row.on });
    }
  }
  return index;
}

export async function loadCatalog(requester, signal, bindings = new Map()) {
  const labels = new Map();
  const models = await getModelList(gatewayConfig, async (target, options) => {
    const response = await requester(target, { ...options, timeoutMs: 10000, signal });
    const rows = response.json?.data;
    if (Array.isArray(rows)) {
      for (const row of rows) {
        if (typeof row?.magpie_label !== "string") continue;
        const [, ...parts] = row.magpie_label.split(" · ");
        labels.set(row.id, safeLabel(parts.join(" · ")));
      }
    }
    return response;
  });
  const catalog = new Set(models.filter(id => id.trim() && !/[\r\n]/.test(id)));
  let rows = [], accountWarning = "";
  try {
    const response = await requester(gatewayConfig.baseUrl + accountsPath, {
      headers: { authorization: "Bearer " + gatewayConfig.apiKey }, signal, timeoutMs: 3500,
    });
    if (response.ok && Array.isArray(response.json?.data)) rows = response.json.data;
    else accountWarning = "暂时无法读取账号目录，仍可使用网关自动分配。";
  } catch (error) {
    // Older or restricted gateways can still run the selected models.
    if (signal?.aborted) throw error;
    accountWarning = "读取账号目录失败，请刷新后重试。";
  }
  const accounts = accountIndex(rows, catalog, bindings);
  const directory = [...new Set([...catalog, ...accounts.keys()])].map(id => {
    const provider = id.includes("/") ? id.split("/")[0] : "";
    const routing = provider === "auto" || provider === "group";
    const source = routing ? (provider === "auto" ? "自动路由" : "路由组") : labels.get(id) || provider || "Magpie";
    return { id, provider, source, routing, ...(!catalog.has(id) && { pinOnly:true }), accounts: routing ? [] : [...(accounts.get(id)?.values() || [])] };
  });
  return { models: directory.map(row => row.id), directory, ...(accountWarning && { accountWarning }) };
}

// Scope a route to one run. The synthetic path never reaches the gateway.
// The compare engine can concurrently call the same model on different accounts.
export function scopedRequester(requester, routes) {
  return (target, options) => {
    const url = new URL(target);
    const match = url.pathname.match(/^\/(acct-[a-f0-9]{24})(\/v1\/.*)$/);
    if (!match) return requester(url, options);
    const route = routes.get(match[1]);
    if (!route || (options.body && route.model !== options.body.model)) throw new Error("指定账号与模型不匹配");
    url.pathname = match[2];
    if (options.method !== "POST") return requester(url, options);
    return requester(url, { ...options, headers: { ...options.headers, "x-magpie-account":encodeURIComponent(route.pin) } });
  };
}
