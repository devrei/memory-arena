import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { boardAt, flipAt, matchesReplayId, slug, totalSteps, type Replay } from "./replay.ts";
import { readReplay, readReplayAnalytics, replaySummaries } from "./replays.server.ts";

// The committed replays: real bot games, checked by the engine when written.
const dir = new URL("../../../replays/", import.meta.url);
const replays: [string, Replay][] = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => [f, JSON.parse(readFileSync(new URL(f, dir), "utf8")) as Replay]);

test("there are replays, each named by its id", () => {
  assert.ok(replays.length > 0);
  for (const [file, r] of replays) assert.ok(matchesReplayId(file.slice(0, -5), r), file);
});

test("additional runs keep distinct IDs and load their own matching analytics", () => {
  const id = "gpt-oss-20b-30-seed1-langchain";
  assert.equal(readReplay(id)?.turns.length, 33);
  assert.equal(replaySummaries().find((summary) => summary.id === id)?.turns, 33);
  assert.equal(readReplayAnalytics(id)?.source, "model");
  assert.equal(readReplayAnalytics("gpt-oss-20b-30-seed1"), undefined);
  assert.equal(readReplay(`${id}-missing`), null);
});

test("the start has every card face down", () => {
  for (const [file, r] of replays) {
    const b = boardAt(r, 0);
    assert.ok(b.cards.every((c) => c === "down"), file);
    assert.equal(b.turn, 0, file);
    assert.equal(b.pairsFound, 0, file);
  }
});

test("the end has every pair found, the last two still showing", () => {
  for (const [file, r] of replays) {
    const b = boardAt(r, totalSteps(r));
    assert.equal(b.pairsFound, r.size.cards / 2, file);
    assert.equal(b.cards.filter((c) => c === "match").length, 2, file);
    assert.equal(b.cards.filter((c) => c === "found").length, r.size.cards - 2, file);
  }
});

test("at every step: one card up mid-turn, two showing after a turn", () => {
  for (const [file, r] of replays) {
    for (let s = 1; s <= totalSteps(r); s++) {
      const b = boardAt(r, s);
      const flip = flipAt(r, s)!;
      const up = b.cards.filter((c) => c === "up").length;
      const showing = b.cards.filter((c) => c === "match" || c === "miss").length;
      if (s % 2 === 1) {
        assert.ok(up === 1 && showing === 0, `${file} step ${s}`);
        assert.equal(b.cards[flip.pos - 1], "up", `${file} step ${s}`);
      } else {
        assert.ok(up === 0 && showing === 2, `${file} step ${s}`);
        assert.equal(b.cards[flip.pos - 1], flip.turn.match ? "match" : "miss", `${file} step ${s}`);
      }
    }
  }
});

test("a pair is found only when the two cards show the same image", () => {
  for (const [file, r] of replays) {
    for (const t of r.turns) assert.equal(r.layout[t.first - 1] === r.layout[t.second - 1], t.match, file);
  }
});

test("steps outside the game are clamped or empty", () => {
  const [, r] = replays[0];
  assert.deepEqual(boardAt(r, -3), boardAt(r, 0));
  assert.deepEqual(boardAt(r, totalSteps(r) + 9), boardAt(r, totalSteps(r)));
  assert.equal(flipAt(r, 0), null);
  assert.equal(flipAt(r, totalSteps(r) + 1), null);
});

test("slug names files as the engine does", () => {
  // The same cases as the engine's TestSlug.
  assert.equal(slug("perfect-memory"), "perfect-memory");
  assert.equal(slug("gpt-oss:20b"), "gpt-oss-20b");
  assert.equal(slug("Claude Opus 5.5"), "claude-opus-5-5");
});
