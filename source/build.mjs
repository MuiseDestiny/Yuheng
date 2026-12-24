// Copied to source/build.mjs in the GitHub checkout. No install scripts run
// in Magpie: the root of the repository already contains the built plugin.
import { build } from "esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function buildStandalone(directory) {
  // Pin strict mode rather than inheriting a parent checkout's tsconfig.
  const options = { absWorkingDir:directory, bundle:true, format:"esm", tsconfigRaw:{compilerOptions:{strict:true}} };
  await build({
    ...options, entryPoints:["magpie/index.mjs"], platform:"node", outfile:"../index.mjs",
  });
  await build({
    ...options, entryPoints:["public/workbench.js"], platform:"browser", target:"es2022", outfile:"../ui/app.js",
    banner:{js:"async function startPlugin() {"},
    footer:{js:`} startPlugin().catch(() => { document.getElementById('loading').textContent = '玉衡加载失败，请重新打开插件或检查本地记录。'; });`},
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!import.meta.url.endsWith("/source/build.mjs")) throw Error("请在项目根目录运行 node magpie/build.mjs --github");
  await buildStandalone(fileURLToPath(new URL(".",import.meta.url)));
}
