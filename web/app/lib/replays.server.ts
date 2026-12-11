// Reads the committed replays from the repo's replays/ folder. Build time
// only (prerender and loaders): the static site reads no files later, and
// the .server name keeps this out of the browser bundle.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { mistakeCounts } from "./mistakes.ts";
import { replayId, type Replay, type ReplaySummary } from "./replay.ts";

// Builds run from web/, so the repo root is one level up.
const DIR = path.join(process.cwd(), "..", "replays");

export function replayIds(): string[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length));
}

export function readReplay(id: string): Replay | null {
  if (!replayIds().includes(id)) return null;
  const r = JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as Replay;
  return replayId(r) === id ? r : null;
}

/**
 * A short summary of every replay, for lists: smallest board first, then by
 * deal, then fewest turns. Lists never carry whole games, which can be large.
 */
export function replaySummaries(): ReplaySummary[] {
  return replayIds()
    .map((id) => readReplay(id)!)
    .sort((a, b) => a.size.cards - b.size.cards || a.seed - b.seed || a.turns.length - b.turns.length)
    .map((r) => ({
      id: replayId(r),
      player: r.player,
      cards: r.size.cards,
      seed: r.seed,
      turns: r.turns.length,
      recordedAt: r.recordedAt,
      mistakes: mistakeCounts(r),
    }));
}
