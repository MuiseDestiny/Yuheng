import { lstat, readFile } from "node:fs/promises";
import { join } from "node:path";

const mime = {png:"png",jpg:"jpeg",jpeg:"jpeg",svg:"svg+xml",webp:"webp",ico:"x-icon",gif:"gif"};
const builtin = new Map([["codex-color", "codex-color.svg"]]);

async function image(path) {
  try {
    const stat = await lstat(path);
    if (!stat.isFile() || !stat.size || stat.size > 1024 * 1024) return;
    const type = mime[path.split(".").pop()];
    const data = await readFile(path);
    return `data:image/${type};base64,${data.toString("base64")}`;
  } catch {
    // The UI cache can be evicted or replaced while a model list is loading.
    return;
  }
}

// Magpie's desktop cache is optional. Never read the credential store, take
// paths from the client, fetch remote icons or return unrelated provider data.
export async function providerMarks(directory, {stateFile, iconsDir, bundledDir}) {
  const wanted = new Set(directory.filter(item=>!item.routing).map(item=>item.provider));
  const references = new Map();
  if (wanted.has("codex")) references.set("codex","codex-color");
  try {
    const stat = await lstat(stateFile);
    if (stat.isFile() && stat.size <= 8 * 1024 * 1024) {
      const rows = JSON.parse(await readFile(stateFile,"utf8"))?.providers?.providers;
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (wanted.has(row?.id) && typeof row.icon === "string") references.set(row.id,row.icon);
        }
      }
    }
  } catch {
    // A new installation may have no provider list cached yet.
  }
  const marks = Object.create(null);
  let budget = 4 * 1024 * 1024;
  for (const [id, ref] of references) {
    const name = /^file:([a-f0-9]{16}\.(?:png|jpe?g|svg|webp|ico|gif))$/.exec(ref)?.[1];
    const asset = builtin.get(ref);
    if (!name && !asset) continue;
    const data = await image(name ? join(iconsDir,name) : join(bundledDir,asset));
    if (!data || data.length > budget) continue;
    marks[id] = data;
    budget -= data.length;
  }
  return marks;
}
