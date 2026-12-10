// Draws the link-preview images (1200×630, one per language) that chat apps
// and social sites show when someone shares the site. Output goes to
// public/og/<lang>.png, which is committed: the site build does not run this.
//
// Run it again after changing the headline, the palette or the images:
//
//   PLAYWRIGHT_FROM=/path/to/a/project/with/playwright node scripts/make-og.mjs
//
// Playwright is not a dependency of this site, so the script borrows it from
// any folder that has it installed (PLAYWRIGHT_FROM, default: this folder).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(here, "..");
const from = process.env.PLAYWRIGHT_FROM ?? web;
const { chromium } = createRequire(path.join(from, "package.json"))("playwright");

const LOCALES = ["en", "ko", "es"];
const HTML_LANG = { en: "en", ko: "ko", es: "es-MX" };
const file = (p) => pathToFileURL(path.join(web, p)).href;
const image = (id) => pathToFileURL(path.join(web, "..", "assets", "images", `${id}.webp`)).href;

// A small board, mid-game: a found pair (golden retriever) and its
// look-alike (labrador) face up beside it, the rest face down. Real images
// from the deck; the colours are Studio Light's, from tokens.css.
const BOARD = [
  { n: 1 }, { n: 2, img: "n9s79", ring: "match" }, { n: 3 }, { n: 4 },
  { n: 5 }, { n: 6 }, { n: 7, img: "4jk26", ring: "miss" }, { n: 8 },
  { n: 9, img: "n9s79", ring: "match" }, { n: 10 }, { n: 11 }, { n: 12 },
];

function html(lang, t) {
  const cards = BOARD.map((c) =>
    c.img
      ? `<div class="card up ${c.ring}"><img src="${image(c.img)}"><b>${c.n}</b></div>`
      : `<div class="card"><span>${c.n}</span></div>`,
  ).join("");
  return `<!doctype html><html lang="${HTML_LANG[lang]}"><head><meta charset="utf-8"><style>
@font-face { font-family: "Space Grotesk"; src: url(${file("node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2")}); font-weight: 300 700; }
@font-face { font-family: "Inter"; src: url(${file("node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #f5f1ea; color: #1d1b18; font-family: Inter, system-ui, sans-serif;
  display: grid; grid-template-columns: 1fr 470px; gap: 56px; align-items: center; padding: 64px 72px; }
.brand { display: flex; align-items: center; gap: 14px; font: 700 30px "Space Grotesk", system-ui, sans-serif; }
.mark { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; width: 38px; }
.mark i { aspect-ratio: 1; border-radius: 4px; background: #1f4d45; }
.mark i:last-child { background: #f3e9d2; box-shadow: inset 0 0 0 2.5px #1f4d45; }
.kicker { margin-top: 52px; color: #1f5a4e; font: 700 22px Inter, system-ui, sans-serif; letter-spacing: 0.06em; text-transform: uppercase; }
h1 { word-break: keep-all; margin-top: 16px; font: 700 62px/1.08 "Space Grotesk", system-ui, sans-serif; letter-spacing: -0.01em; }
.board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; padding: 18px; border-radius: 22px; background: #e9e2d6; }
.card { position: relative; aspect-ratio: 1; border-radius: 12px; background: #1f4d45; display: grid; place-items: center; overflow: hidden; }
.card span { color: #f3e9d2; font: 700 30px "Space Grotesk", system-ui, sans-serif; }
.card img { width: 100%; height: 100%; object-fit: cover; background: #fffdf9; }
.card b { position: absolute; top: 6px; left: 6px; min-width: 24px; padding: 0 6px; border-radius: 99px; background: #1f4d45; color: #f3e9d2; font: 700 14px/1.6 Inter, sans-serif; text-align: center; }
.up.match { outline: 6px solid #1f5a4e; outline-offset: -6px; }
.up.miss { outline: 5px dashed #655e53; outline-offset: -5px; }
</style></head><body>
<div>
  <div class="brand"><div class="mark"><i></i><i></i><i></i><i></i></div>${t.meta.title}</div>
  <p class="kicker">${t.landing.kicker}</p>
  <h1>${t.landing.heading}</h1>
</div>
<div class="board">${cards}</div>
</body></html>`;
}

const outDir = path.join(web, "public", "og");
mkdirSync(outDir, { recursive: true });
// The page is opened from a file, not set from a string: only a file page
// may load the fonts and card images, which are local files too.
const tmp = mkdtempSync(path.join(os.tmpdir(), "memory-og-"));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of LOCALES) {
  const t = JSON.parse(readFileSync(path.join(web, "app", "i18n", `${lang}.json`), "utf8"));
  const htmlFile = path.join(tmp, `${lang}.html`);
  writeFileSync(htmlFile, html(lang, t));
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const broken = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length);
  if (broken) throw new Error(`${lang}: ${broken} card image(s) did not load`);
  const out = path.join(outDir, `${lang}.png`);
  await page.screenshot({ path: out });
  console.log("wrote", path.relative(web, out));
}
await browser.close();
