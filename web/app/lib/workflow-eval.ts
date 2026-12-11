// Results of the one Roboflow Workflow Eval run, on 2026-12-11 (eval
// "Same picture?", 22 pairs of deck pictures, run against both workflows).
// Real results, copied from Roboflow's run report so the site can show them.
// kind: look-alike = two different but similar pictures; different = two
// clearly different pictures; same = one picture twice.
export const WORKFLOW_EVAL = {
  recordedAt: "2026-12-11",
  threshold: 0.99, // CLIP: "same" when the similarity is at least this
  closestLookAlike: 0.977, // highest similarity of two different pictures, seen before the run
  medianMs: { captions: 1416, clip: 440 },
  pairs: [
    { a: "2erec", b: "9hjp5", kind: "look-alike", captions: false, clip: true },
    { a: "6zmk7", b: "5dt9d", kind: "look-alike", captions: false, clip: true },
    { a: "n9s79", b: "4jk26", kind: "look-alike", captions: false, clip: true },
    { a: "jdjur", b: "ctbbn", kind: "look-alike", captions: true, clip: true },
    { a: "jexbh", b: "fsg5k", kind: "look-alike", captions: true, clip: true },
    { a: "ztkdq", b: "ydq7k", kind: "look-alike", captions: true, clip: true },
    { a: "yz4a4", b: "n5ddq", kind: "look-alike", captions: true, clip: true },
    { a: "tweu4", b: "cmmh8", kind: "look-alike", captions: true, clip: true },
    { a: "94mqj", b: "2h8se", kind: "look-alike", captions: true, clip: true },
    { a: "4vf39", b: "zyfhv", kind: "different", captions: false, clip: true },
    { a: "7e9sg", b: "qez8c", kind: "different", captions: true, clip: true },
    { a: "xr7xu", b: "xcbqg", kind: "different", captions: true, clip: true },
    { a: "xcauq", b: "2wfs3", kind: "different", captions: true, clip: true },
    { a: "g6bp8", b: "4dj2z", kind: "different", captions: true, clip: true },
    { a: "m9wab", b: "kw4vr", kind: "different", captions: true, clip: true },
    { a: "tmr3h", b: "j5xrx", kind: "different", captions: true, clip: true },
    { a: "jdjur", b: "jdjur", kind: "same", captions: true, clip: true },
    { a: "6zmk7", b: "6zmk7", kind: "same", captions: true, clip: true },
    { a: "94mqj", b: "94mqj", kind: "same", captions: true, clip: true },
    { a: "2erec", b: "2erec", kind: "same", captions: true, clip: true },
    { a: "yz4a4", b: "yz4a4", kind: "same", captions: true, clip: true },
    { a: "jexbh", b: "jexbh", kind: "same", captions: true, clip: true },
  ],
} as const;

export type EvalMethod = "captions" | "clip";

export function evalScore(method: EvalMethod) {
  const pairs = WORKFLOW_EVAL.pairs;
  return { right: pairs.filter((p) => p[method]).length, total: pairs.length };
}
