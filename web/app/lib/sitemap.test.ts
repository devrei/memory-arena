import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";

import { buildSitemap, pageUrl } from "./sitemap.ts";

// The real pages: the site's sections and the committed replays.
const replays = readdirSync(new URL("../../../replays/", import.meta.url))
  .filter((f) => f.endsWith(".json"))
  .map((f) => `replays/${f.slice(0, -".json".length)}`);
const pages = ["", "games", "cards", "how", ...replays];
const input = {
  siteUrl: "https://devrei.github.io/memory-arena",
  locales: ["en", "ko", "es"],
  htmlLang: { en: "en", ko: "ko", es: "es-MX" },
  pages,
};
const xml = buildSitemap(input);

test("every page is listed once in every language", () => {
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, pages.length * 3);
  assert.equal(new Set(locs).size, locs.length);
  assert.ok(locs.includes("https://devrei.github.io/memory-arena/es/replays/random-30-seed1/"));
});

test("addresses end in a slash, as GitHub Pages serves them", () => {
  assert.equal(pageUrl(input.siteUrl, "en", ""), "https://devrei.github.io/memory-arena/en/");
  assert.equal(pageUrl(input.siteUrl, "ko", "how"), "https://devrei.github.io/memory-arena/ko/how/");
  for (const m of xml.matchAll(/(?:<loc>|href=")([^<"]+)/g)) assert.ok(m[1].endsWith("/"), m[1]);
});

test("each entry lists all three languages and a default", () => {
  const entries = xml.split("<url>").slice(1);
  for (const e of entries) {
    for (const lang of ["en", "ko", "es-MX", "x-default"]) assert.ok(e.includes(`hreflang="${lang}"`), lang);
  }
});
