import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

import key from "../../../assets/images/images.json" with { type: "json" };
import { byTheme, type AnswerKey } from "./images.ts";

const images = (key as AnswerKey).images;

test("the key has 50 images with unique ids, each with a committed file", () => {
  assert.equal(images.length, 50);
  assert.equal(new Set(images.map((i) => i.id)).size, 50);
  for (const i of images) assert.ok(existsSync(new URL(`../../../assets/images/${i.id}.webp`, import.meta.url)), i.id);
});

test("byTheme keeps every image once", () => {
  const groups = byTheme(images);
  assert.equal([...groups.values()].flat().length, 50);
  assert.deepEqual([...groups.keys()], ["animal", "food", "object"]);
});
