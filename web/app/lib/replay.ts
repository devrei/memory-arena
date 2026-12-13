// A recorded game, as the engine writes it to replays/<id>.json, and what
// the board looks like at any step of it. The engine checks every replay
// against the rules before writing it; this file only reads.
//
// A "step" is one flip. Step 0 is the start, with every card face down; a
// game of T turns has 2T steps.

import type { MessageKey } from "../i18n/t.ts";
import type { ImageId } from "./images.ts";
import type { MistakeType } from "./mistakes.ts";

export type Size = { cards: number; cols: number; rows: number };
export type Turn = { first: number; second: number; match: boolean };

/** The two players with no AI, named by a key the site translates. */
export type BotName = "random" | "perfect-memory";

/**
 * How an AI player was run: "ollama" (a local model: the name is known) or
 * "mcp" (an outside client that named its own model).
 */
export type Via = "ollama" | "mcp";

/**
 * Who played: a bot, or an AI player named by its model ("gpt-oss:20b"),
 * shown as it is. Only an AI player has `via`, and it always has one.
 */
export type Player = { kind: "bot"; name: BotName } | { kind: "agent"; name: string; via: Via };

/** What the vision model said about each picture: image id -> caption. */
export type Vision = { models: string; recordedAt: string; captions: Record<ImageId, string> };

export type Replay = {
  format: 1;
  player: Player;
  recordedAt: string; // YYYY-MM-DD, the day it was played
  seed: number;
  size: Size;
  layout: ImageId[]; // image id at each position; layout[0] is position 1
  turns: Turn[];
  vision?: Vision; // AI games only: the bots read the truth
};

/** What a list of games shows about each one. */
export type ReplaySummary = {
  mistakes: Record<MistakeType, number>; // wasted turns by cause
  id: string;
  player: Player;
  cards: number;
  seed: number;
  turns: number;
  recordedAt: string;
};

/**
 * Lower-case letters and digits, every other run of characters one hyphen:
 * "gpt-oss:20b" -> "gpt-oss-20b". The same rule as the engine's Slug.
 */
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The replay's file name without .json, as the engine names it. */
export const replayId = (r: Replay) => `${slug(r.player.name)}-${r.size.cards}-seed${r.seed}`;

/** A suffix distinguishes additional games by the same player on the same board. */
export const matchesReplayId = (id: string, r: Replay) => {
  const base = replayId(r);
  return id === base || (id.startsWith(`${base}-`) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id.slice(base.length + 1)));
};

/**
 * True when vision described two different pictures in the same words: the
 * player could not tell them apart, whatever its memory.
 */
export function sameCaption(r: Replay, a: number, b: number): boolean {
  if (!r.vision) return false;
  const [ia, ib] = [r.layout[a - 1], r.layout[b - 1]];
  return ia !== ib && r.vision.captions[ia] === r.vision.captions[ib];
}

/**
 * How one card looks at a step:
 * - down: face down, showing its number
 * - up: the first card of the turn, face up
 * - match / miss: the two cards of a turn that just ended
 * - found: its pair was found on an earlier turn
 */
export type CardState = "down" | "up" | "match" | "miss" | "found";

export type Board = {
  cards: CardState[]; // cards[0] is position 1
  turn: number; // the turn the last flip belongs to, from 1; 0 at the start
  pairsFound: number;
};

export const totalSteps = (r: Replay) => r.turns.length * 2;

/** The board after `step` flips. */
export function boardAt(r: Replay, step: number): Board {
  const s = Math.max(0, Math.min(step, totalSteps(r)));
  const cards: CardState[] = r.layout.map(() => "down");
  const done = Math.floor(s / 2); // turns finished
  let pairsFound = 0;

  for (let i = 0; i < done; i++) {
    const t = r.turns[i];
    if (t.match) {
      pairsFound++;
      cards[t.first - 1] = "found";
      cards[t.second - 1] = "found";
    }
  }

  if (s % 2 === 1) {
    // Halfway through a turn: one card is face up.
    cards[r.turns[done].first - 1] = "up";
  } else if (done > 0) {
    // A turn just ended: both of its cards are still showing.
    const t = r.turns[done - 1];
    const shown: CardState = t.match ? "match" : "miss";
    cards[t.first - 1] = shown;
    cards[t.second - 1] = shown;
  }

  return { cards, turn: Math.ceil(s / 2), pairsFound };
}

/** The flip made at `step` (from 1): which card, and whether it ends a turn. */
export function flipAt(r: Replay, step: number): { pos: number; second: boolean; turn: Turn } | null {
  if (step < 1 || step > totalSteps(r)) return null;
  const turn = r.turns[Math.floor((step - 1) / 2)];
  const second = step % 2 === 0;
  return { pos: second ? turn.second : turn.first, second, turn };
}

/** A player's name for people: a bot's is translated, a model's shown as it is. */
export const playerName = (p: Player, translate: (key: MessageKey) => string) =>
  p.kind === "bot" ? translate(`players.${p.name}`) : p.name;
