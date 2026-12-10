// A recorded game, as the engine writes it to replays/<id>.json, and what
// the board looks like at any step of it. The engine checks every replay
// against the rules before writing it; this file only reads.
//
// A "step" is one flip. Step 0 is the start, with every card face down; a
// game of T turns has 2T steps.

export type Size = { cards: number; cols: number; rows: number };
export type Turn = { first: number; second: number; match: boolean };

export type Replay = {
  format: 1;
  player: { kind: "bot"; name: string };
  recordedAt: string; // YYYY-MM-DD, the day it was played
  seed: number;
  size: Size;
  layout: string[]; // image id at each position; layout[0] is position 1
  turns: Turn[];
};

/** What a list of games shows about each one. */
export type ReplaySummary = { id: string; player: string; cards: number; turns: number; recordedAt: string };

/** The replay's file name without .json, as the engine names it. */
export const replayId = (r: Replay) => `${r.player.name}-${r.size.cards}-seed${r.seed}`;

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
