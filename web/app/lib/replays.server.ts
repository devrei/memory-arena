// Reads the committed replays from the repo's replays/ folder. Build time
// only (prerender and loaders): the static site reads no files later, and
// the .server name keeps this out of the browser bundle.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { parseAnalytics, type Analytics } from "./local-recording.ts";
import { mistakeCounts } from "./mistakes.ts";
import { matchesReplayId, type Replay, type ReplaySummary } from "./replay.ts";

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
  return matchesReplayId(id, r) ? r : null;
}

export function readReplayAnalytics(id: string): Analytics | undefined {
  if (!readReplay(id)) return undefined;
  const file = path.join(DIR, "analytics", `${id}.json`);
  if (!existsSync(file)) return undefined;
  const bytes = readFileSync(path.join(DIR, `${id}.json`));
  const hash = createHash("sha256").update(bytes).digest("hex");
  return parseAnalytics(JSON.parse(readFileSync(file, "utf8")), hash);
}

/**
 * A short summary of every replay, for lists: smallest board first, then by
 * deal, then fewest turns. Lists never carry whole games, which can be large.
 */
export function replaySummaries(): ReplaySummary[] {
  return replayIds()
    .map((id) => ({ id, replay: readReplay(id) }))
    .map(({ id, replay }) => {
      if (!replay) throw new Error(`Invalid replay ID: ${id}`);
      return { id, replay };
    })
    .sort((a, b) => a.replay.size.cards - b.replay.size.cards || a.replay.seed - b.replay.seed || a.replay.turns.length - b.replay.turns.length)
    .map(({ id, replay: r }) => ({
      id,
      player: r.player,
      cards: r.size.cards,
      seed: r.seed,
      turns: r.turns.length,
      recordedAt: r.recordedAt,
      mistakes: mistakeCounts(r),
    }));
}
