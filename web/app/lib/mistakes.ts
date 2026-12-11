// Sorts every wasted turn of a replay into one cause: vision, memory or
// strategy. A turn is wasted when it misses and a player who remembered
// everything it was told would not have missed it. Misses while exploring
// (two cards never seen, the first one's partner not seen either) are how
// the game is played, not mistakes.
//
// The rules judge the player by what it was told, never by the truth it
// could not see: an AI player hears each card only as vision's caption.
// Bots read the truth, so for them the "caption" is the image id itself,
// and vision can never be to blame.
//
// Each wasted turn gets exactly one cause, checked in this order:
//
// 1. Vision: the player paired its first card with a card it had seen
//    whose caption was the same, but the pictures differ (look-alikes
//    described alike); or the first card's partner had been seen under a
//    different caption (one picture described two ways), so the player
//    could not know they match; or the partner had been seen, but so had
//    a different picture with the same caption, so the player could not
//    tell which of them was the match.
// 2. Memory: the first card's partner had been seen, under the same
//    caption, and was still on the board, but the player flipped
//    something else: it forgot, or mixed up where the card was.
// 3. Strategy: nothing it was told pointed to a match, yet it spent a flip
//    on a card it already knew (first or second) while cards it had never
//    seen were still face down. A known card teaches nothing new.
//
// Vision always gives one picture the same caption (both cards of a pair
// are the same picture), so the second half of rule 1 cannot happen with
// the recorded captions; it is kept so the rules stay true if that changes.

import type { Replay } from "./replay.ts";

export const MISTAKE_TYPES = ["vision", "memory", "strategy"] as const;
export type MistakeType = (typeof MISTAKE_TYPES)[number];

/**
 * Which rule found the mistake, so it can be explained in words:
 * - alike: paired with a known card described the same, a different picture
 * - twoWays: the partner was known, described differently
 * - unsure: the partner was known, but so was a look-alike described the same
 * - forgot: the partner was known, described the same, and passed over
 * - knownFirst / knownSecond: a flip spent on a known card for nothing
 */
export type Reason = "alike" | "twoWays" | "unsure" | "forgot" | "knownFirst" | "knownSecond";

export type Mistake = { type: MistakeType; reason: Reason; partner: number };

const TYPE: Record<Reason, MistakeType> = {
  alike: "vision",
  twoWays: "vision",
  unsure: "vision",
  forgot: "memory",
  knownFirst: "strategy",
  knownSecond: "strategy",
};

/** The mistake of each turn, or null for a match or a fair miss. */
export function mistakes(r: Replay): (Mistake | null)[] {
  const id = (pos: number) => r.layout[pos - 1];
  const said = (pos: number) => (r.vision ? r.vision.captions[id(pos)] : id(pos));
  // Positions flipped before and still on the board.
  const seen = new Set<number>();
  const found = new Set<number>();
  const unseenLeft = () => r.layout.length - found.size - seen.size;

  return r.turns.map((t) => {
    const { first: a, second: b } = t;
    let reason: Reason | null = null;
    // The other card of the first card's pair.
    const partner = r.layout.findIndex((im, i) => im === id(a) && i + 1 !== a) + 1;
    if (!t.match) {
      // Unseen cards before the first flip, not counting the first card.
      const fresh = unseenLeft() - (seen.has(a) ? 0 : 1);
      const lookAlikeSeen = [...seen].some((p) => id(p) !== id(a) && said(p) === said(a));
      if (seen.has(b) && b !== a && said(b) === said(a)) reason = "alike";
      else if (seen.has(partner) && said(partner) !== said(a)) reason = "twoWays";
      else if (seen.has(partner) && lookAlikeSeen) reason = "unsure";
      else if (seen.has(partner)) reason = "forgot";
      else if (seen.has(a) && fresh > 0) reason = "knownFirst";
      else if (seen.has(b) && fresh > 0) reason = "knownSecond";
    }
    for (const p of [a, b]) {
      if (t.match) {
        seen.delete(p);
        found.add(p);
      } else seen.add(p);
    }
    return reason ? { type: TYPE[reason], reason, partner } : null;
  });
}

/** How many wasted turns of each kind. */
export function mistakeCounts(r: Replay): Record<MistakeType, number> {
  const counts = { vision: 0, memory: 0, strategy: 0 };
  for (const m of mistakes(r)) if (m) counts[m.type]++;
  return counts;
}
