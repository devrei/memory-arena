import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { mistakes } from "./mistakes.ts";
import type { Replay } from "./replay.ts";

// The committed replays: real games. Each expectation below was checked by
// hand against the turn, the captions and the answer key.
const dir = new URL("../../../replays/", import.meta.url);
const read = (id: string) => JSON.parse(readFileSync(new URL(`${id}.json`, dir), "utf8")) as Replay;
const all = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => [f, read(f.replace(/\.json$/, ""))] as const);

/** The mistakes of a game as "turn:type", turns counted from 1. */
const listed = (r: Replay) =>
  mistakes(r)
    .map((m, i) => (m ? `${i + 1}:${m.type}` : ""))
    .filter(Boolean);

test("a match is never a mistake", () => {
  for (const [file, r] of all) {
    mistakes(r).forEach((m, i) => {
      if (r.turns[i].match) assert.equal(m, null, `${file} turn ${i + 1}`);
    });
  }
});

test("the perfect-memory bot makes none, on every board", () => {
  for (const [file, r] of all) {
    if (r.player.name === "perfect-memory") assert.deepEqual(listed(r), [], file);
  }
});

test("bots read the truth, so vision is never to blame for them", () => {
  for (const [file, r] of all) {
    if (r.player.kind === "bot") assert.ok(!mistakes(r).some((m) => m?.type === "vision"), file);
  }
});

test("the random bot's misses are mostly forgetting", () => {
  const m = mistakes(read("random-30-seed1"));
  assert.ok(m.filter((x) => x?.type === "memory").length > 100);
});

test("Claude on deal 1: a guess on two chairs, then two dogs described alike", () => {
  // Turn 10: a new chair (14, "a wooden chair") paired with a known chair
  // under a different caption (11), while unseen cards remained: strategy.
  // Turns 16 and 17: both dog pictures are "a dog sitting on the surface".
  const r = read("claude-opus-5-5-30-seed1");
  assert.deepEqual(listed(r), ["10:strategy", "16:vision", "17:vision"]);
  const m = mistakes(r);
  assert.equal(m[9]?.reason, "knownSecond");
  assert.equal(m[15]?.reason, "alike");
  // Turn 17: it guessed card 12 for the new dog 22, whose partner was 21.
  assert.deepEqual(m[16], { type: "vision", reason: "alike", partner: 21 });
});

test("gpt-oss on deal 1: known partners passed over", () => {
  // Turn 18 is memory, not vision: the other dog pair was already found
  // (turn 16), so card 12 was the only dog left with that caption.
  // Turn 21: 11's partner 28 was known, under 11's own caption, but it
  // turned 14, the other chair.
  assert.deepEqual(listed(read("gpt-oss-20b-30-seed1")), [
    "5:memory",
    "10:strategy",
    "14:memory",
    "18:memory",
    "19:memory",
    "21:memory",
  ]);
});
