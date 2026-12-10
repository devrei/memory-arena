import assert from "node:assert/strict";
import { test } from "node:test";

import en from "./en.json" with { type: "json" };
import es from "./es.json" with { type: "json" };
import ko from "./ko.json" with { type: "json" };
import { format, lookup, translate, type Messages } from "./t.ts";

test("lookup finds nested keys and shows missing ones", () => {
  assert.equal(lookup(en, "meta.title"), "Memory Arena");
  assert.equal(lookup(en, "home.nope"), "home.nope");
  assert.equal(lookup(en, "home"), "home");
});

test("format fills placeholders and leaves unknown ones", () => {
  assert.equal(format("{count} pairs of {count}", { count: 50 }), "50 pairs of 50");
  assert.equal(format("{missing}"), "{missing}");
  assert.equal(translate(en, "home.imagesLead", { count: 50 }).startsWith("50 images"), true);
});

// Every key in English exists in every other language, and the reverse.
function keys(m: Messages, prefix = ""): string[] {
  return Object.entries(m).flatMap(([k, v]) => (typeof v === "string" ? [prefix + k] : keys(v, `${prefix}${k}.`)));
}
test("languages have the same keys", () => {
  for (const other of [ko, es]) assert.deepEqual(keys(other).sort(), keys(en).sort());
});
