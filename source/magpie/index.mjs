import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createService } from "./service.mjs";
import { gatewayRequester } from "./gateway.mjs";

const manifest = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const { port } = manifest.magpie.page.service;
let server, retry, starting;

async function listen() {
  const handle = createService({
    port,
    uiDir: fileURLToPath(new URL("./ui/", import.meta.url)),
    stateDir: join(homedir(), ".config", manifest.name),
    markPaths: {
      stateFile: join(homedir(), ".cache/magpie/providers-state.json"),
      iconsDir: join(homedir(), ".config/magpie/icons"),
      bundledDir: fileURLToPath(new URL("./provider-marks/", import.meta.url)),
    },
    downloads: join(homedir(), "Downloads"),
    requester: gatewayRequester(process.env.MAGPIE_ADDR),
  });
  const start = () => {
    server = Bun.serve({
      hostname: "127.0.0.1", port, idleTimeout: 0, maxRequestBodySize: 12 * 1024 * 1024,
      fetch: handle,
    });
    server.unref();
  };
  try {
    start();
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    // A CLI host and the desktop can load the same plugin during installation.
    // Only share a known APICheck listener. If the CLI won the race, take over
    // when it exits, without restarting Magpie or touching other services.
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      redirect: "error", proxy: null, signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (!response) start();
    else {
      if (!response.ok || !(await response.text()).includes('<meta name="apicheck-session"')) throw error;
      retry = setInterval(() => {
        try { start(); } catch (cause) {
          if (cause.code === "EADDRINUSE") return;
          console.error("玉衡无法接管本机服务", cause.code);
        }
        clearInterval(retry);
      }, 2000);
      retry.unref();
    }
  }
  process.stdin.once("end", () => {
    clearInterval(retry);
    server?.stop(true);
    starting = undefined;
  });
}

export default {
  id: manifest.name,
  async server() {
    starting ??= listen().catch(error => { starting = undefined; throw error; });
    await starting;
    return {};
  },
};
