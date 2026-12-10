// After a build with BASE_PATH set, React Router writes the pages under
// build/client/<base>/ while scripts and images stay at build/client/.
// GitHub Pages serves the uploaded folder itself at /<base>/, so the pages
// move up beside them. The single-page fallback becomes 404.html, which
// Pages shows for any address without a file.
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";

const base = (process.env.BASE_PATH ?? "").replace(/^\/|\/$/g, "");
if (!base) throw new Error("set BASE_PATH, e.g. BASE_PATH=/memory-arena");
const root = new URL("../build/client/", import.meta.url);
const nested = new URL(`${base}/`, root);
if (!existsSync(nested)) throw new Error(`no build/client/${base}/: build with BASE_PATH first`);

renameSync(new URL("index.html", root), new URL("404.html", root));
for (const name of readdirSync(nested)) {
  const to = new URL(name, root);
  rmSync(to, { recursive: true, force: true });
  renameSync(new URL(name, nested), to);
}
rmSync(nested, { recursive: true });
console.log(`pages moved up from build/client/${base}/; fallback is 404.html`);
