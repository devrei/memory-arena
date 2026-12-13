// Serve the flattened Pages build, stripping BASE_PATH as GitHub Pages does.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "build", "client");
const PORT = Number(process.argv[2] ?? 4402);
const BASE = process.env.BASE_PATH ?? "";
const TYPES = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

function find(urlPath) {
  if (BASE) {
    if (urlPath !== BASE && !urlPath.startsWith(`${BASE}/`)) return null;
    urlPath = urlPath.slice(BASE.length) || "/";
  }
  const clean = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, "");
  const file = path.join(ROOT, clean);
  if (!file.startsWith(ROOT)) return null;
  if (existsSync(file) && statSync(file).isFile()) return file;
  const index = path.join(file, "index.html");
  if (existsSync(index)) return index;
  if (existsSync(`${file}.html`)) return `${file}.html`;
  return null;
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const file = find(url.pathname);
  const body = file ?? path.join(ROOT, "404.html");
  response.writeHead(file ? 200 : 404, { "content-type": TYPES[path.extname(body)] ?? "application/octet-stream" });
  createReadStream(body).pipe(response);
}).listen(PORT, "127.0.0.1", () => console.log(`serving build/client/ on http://127.0.0.1:${PORT}${BASE}/`));
