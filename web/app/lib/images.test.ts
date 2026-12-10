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

test("look-alikes come in pairs; every other image stands alone", () => {
  const sizes = new Map<string, number>();
  for (const i of images) sizes.set(i.group, (sizes.get(i.group) ?? 0) + 1);
  assert.equal([...sizes.values()].filter((n) => n === 2).length, 9);
  assert.ok([...sizes.values()].every((n) => n <= 2));
});

test("retired images are out of the deck but still on disk", () => {
  const { retired } = key as AnswerKey;
  const deck = new Set(images.map((i) => i.id));
  for (const i of retired) {
    assert.ok(!deck.has(i.id), i.id);
    assert.ok(existsSync(new URL(`../../../assets/images/${i.id}.webp`, import.meta.url)), i.id);
  }
});

test("byTheme keeps every image once", () => {
  const groups = byTheme(images);
  assert.equal([...groups.values()].flat().length, 50);
  assert.deepEqual([...groups.keys()], ["animal", "food", "object"]);
});
