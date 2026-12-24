// The Bun host authenticates the public "magpie-<agent>" alias on its own
// loopback port. No account key or gateway key is read by this plugin.
export const gatewayConfig = { baseUrl: "https://magpie.local", apiKey: "via-host" };
export const accountsPath = "/v1/magpie/accounts?models=1";

function gatewayHeaders(input) {
  // Magpie treats even dotted "magpie-<agent>" strings as valid aliases.
  // Map only the exact placeholder, leaving the audit's invalid probe invalid.
  const headers = { accept: "application/json", ...input };
  if (headers.authorization === "Bearer " + gatewayConfig.apiKey) headers.authorization = "Bearer magpie-apicheck";
  if (headers["x-api-key"] === gatewayConfig.apiKey) headers["x-api-key"] = "magpie-apicheck";
  return headers;
}

export function gatewayOrigin(address) {
  if (!address) throw new Error("Magpie 未提供网关地址");
  const url = new URL(address.includes("://") ? address : `http://${address}`);
  if (!["http:", "https:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      || !url.port || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("仅支持 Magpie 的本机网关");
  }
  return url.origin;
}

export function gatewayRequester(address, transport = fetch) {
  const origin = gatewayOrigin(address);
  return async (target, options = {}) => {
    const url = new URL(target);
    const path = url.pathname + url.search;
    const accounts = path === accountsPath && (options.method ?? "GET") === "GET" && !options.body;
    if (url.origin !== gatewayConfig.baseUrl || (!accounts && !/^\/v1\/(?:models|responses|chat\/completions|messages)$/.test(path))) {
      throw new Error("仅支持 Magpie 网关接口");
    }
    const { body, headers, signal, timeoutMs = 35000, maxBytes = 2 * 1024 * 1024 } = options;
    const signals = [signal, timeoutMs && AbortSignal.timeout(timeoutMs)].filter(Boolean);
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    const response = await transport(origin + path, {
      method: options.method || "GET",
      headers: { ...gatewayHeaders(headers), ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.any(signals),
      redirect: "error",
      proxy: null,
    });
    const ttfbMs = elapsed();
    const streamed = Boolean(options.stream && response.headers.get("content-type")?.includes("text/event-stream"));
    const events = [];
    const decoder = new TextDecoder();
    let bytes = 0, text = "", pending = "";
    const consume = (line) => {
      if (!line.startsWith("data:")) return;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") return;
      let event;
      try { event = JSON.parse(data); } catch { return; }
      if (options.retainStreamData !== false) events.push(event);
      options.onStreamEvent?.(event);
    };
    if (response.body) {
      for await (const chunk of response.body) {
        bytes += chunk.byteLength;
        if (bytes > maxBytes) throw new Error("网关返回内容超过大小限制");
        const decoded = decoder.decode(chunk, { stream: true });
        if (streamed) {
          const lines = (pending + decoded).split(/\r?\n/);
          pending = lines.pop();
          lines.forEach(consume);
        } else text += decoded;
      }
    }
    let json = null;
    if (streamed) {
      consume(pending + decoder.decode());
      json = { streamEvents: events };
    } else {
      text += decoder.decode();
      try { json = JSON.parse(text); } catch { /* A plain HTTP error can be text. */ }
    }
    return {
      ok: response.ok, status: response.status, headers: response.headers, json,
      text, streamed, streamEvents: events, bytes, ttfbMs, totalMs: elapsed(),
    };
  };
}
