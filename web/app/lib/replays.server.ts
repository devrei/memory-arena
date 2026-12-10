// Reads the committed replays from the repo's replays/ folder. Build time
// only (prerender and loaders): the static site reads no files later, and
// the .server name keeps this out of the browser bundle.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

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
 * A short summary of every replay, for lists: smallest board first, perfect
 * memory before random. Lists never carry whole games, which can be large.
 */
export function replaySummaries(): ReplaySummary[] {
  return replayIds()
    .map((id) => readReplay(id)!)
    .sort((a, b) => a.size.cards - b.size.cards || a.player.name.localeCompare(b.player.name))
    .map((r) => ({ id: replayId(r), player: r.player.name, cards: r.size.cards, turns: r.turns.length, recordedAt: r.recordedAt }));
}
