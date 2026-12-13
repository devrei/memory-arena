import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { parseAnalytics, parseLocalReplay, summarizeAnalytics } from "./local-recording.ts";

const bytes = readFileSync(new URL("../../../replays/gpt-oss-20b-30-seed1.json", import.meta.url));
const replay = JSON.parse(bytes.toString("utf8"));
const images = new Set<string>(replay.layout);
const hash = createHash("sha256").update(bytes).digest("hex");

test("local replay validation accepts a checked recording and rejects invalid moves", () => {
  assert.equal(parseLocalReplay(replay, images).turns.length, replay.turns.length);
  const invalid = structuredClone(replay);
  invalid.turns[0].second = invalid.turns[0].first;
  assert.throws(() => parseLocalReplay(invalid, images), /Invalid turn/);
  assert.throws(() => parseLocalReplay({ ...replay, turns: [] }, images), /not complete/);
});

test("analytics must match the exact replay and contain valid timing events", () => {
  const value = {
    version: 1,
    source: "model",
    replaySha256: hash,
    events: [{ kind: "tool", name: "flip", durationMs: 42, status: "ok" }],
  };
  assert.equal(parseAnalytics(value, hash).events[0].durationMs, 42);
  assert.throws(() => parseAnalytics(value, "0".repeat(64)), /do not match/);
  assert.throws(() => parseAnalytics({ ...value, events: [{ ...value.events[0], durationMs: -1 }] }, hash), /Invalid/);
});

test("analytics totals include timed errors and exclude missing durations", () => {
  const data = parseAnalytics({
    version: 1, source: "model", replaySha256: hash,
    events: [
      { kind: "model", name: "model", durationMs: 2000, status: "ok" },
      { kind: "tool", name: "flip", durationMs: 5, status: "error" },
      { kind: "tool", name: "flip", durationMs: null, status: "incomplete" },
      { kind: "tool", name: "board", durationMs: 0, status: "ok" },
    ],
  }, hash);
  assert.deepEqual(summarizeAnalytics(data.events), {
    models: 1, tools: 3, errors: 1,
    durations: [
      { name: "model", calls: 1, timed: 1, totalMs: 2000 },
      { name: "flip", calls: 2, timed: 1, totalMs: 5 },
      { name: "board", calls: 1, timed: 1, totalMs: 0 },
    ],
  });
  assert.deepEqual(summarizeAnalytics([]).durations, []);
});
