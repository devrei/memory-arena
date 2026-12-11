// Results of the one Roboflow Workflow Eval run, on 2026-12-11 (eval
// "Same picture?", 22 pairs of deck pictures, run against both workflows).
// Real results, copied from Roboflow's run report so the site can show them.
// kind: look-alike = two different but similar pictures; different = two
// clearly different pictures; same = one picture twice.
import { imageId } from "./images.ts";

export const WORKFLOW_EVAL = {
  recordedAt: "2026-12-11",
  threshold: 0.99, // CLIP: "same" when the similarity is at least this
  closestLookAlike: 0.977, // highest similarity of two different pictures, seen before the run
  medianMs: { captions: 1416, clip: 440 },
  pairs: [
    { a: imageId("2erec"), b: imageId("9hjp5"), kind: "look-alike", captions: false, clip: true },
    { a: imageId("6zmk7"), b: imageId("5dt9d"), kind: "look-alike", captions: false, clip: true },
    { a: imageId("n9s79"), b: imageId("4jk26"), kind: "look-alike", captions: false, clip: true },
    { a: imageId("jdjur"), b: imageId("ctbbn"), kind: "look-alike", captions: true, clip: true },
    { a: imageId("jexbh"), b: imageId("fsg5k"), kind: "look-alike", captions: true, clip: true },
    { a: imageId("ztkdq"), b: imageId("ydq7k"), kind: "look-alike", captions: true, clip: true },
    { a: imageId("yz4a4"), b: imageId("n5ddq"), kind: "look-alike", captions: true, clip: true },
    { a: imageId("tweu4"), b: imageId("cmmh8"), kind: "look-alike", captions: true, clip: true },
    { a: imageId("94mqj"), b: imageId("2h8se"), kind: "look-alike", captions: true, clip: true },
    { a: imageId("4vf39"), b: imageId("zyfhv"), kind: "different", captions: false, clip: true },
    { a: imageId("7e9sg"), b: imageId("qez8c"), kind: "different", captions: true, clip: true },
    { a: imageId("xr7xu"), b: imageId("xcbqg"), kind: "different", captions: true, clip: true },
    { a: imageId("xcauq"), b: imageId("2wfs3"), kind: "different", captions: true, clip: true },
    { a: imageId("g6bp8"), b: imageId("4dj2z"), kind: "different", captions: true, clip: true },
    { a: imageId("m9wab"), b: imageId("kw4vr"), kind: "different", captions: true, clip: true },
    { a: imageId("tmr3h"), b: imageId("j5xrx"), kind: "different", captions: true, clip: true },
    { a: imageId("jdjur"), b: imageId("jdjur"), kind: "same", captions: true, clip: true },
    { a: imageId("6zmk7"), b: imageId("6zmk7"), kind: "same", captions: true, clip: true },
    { a: imageId("94mqj"), b: imageId("94mqj"), kind: "same", captions: true, clip: true },
    { a: imageId("2erec"), b: imageId("2erec"), kind: "same", captions: true, clip: true },
    { a: imageId("yz4a4"), b: imageId("yz4a4"), kind: "same", captions: true, clip: true },
    { a: imageId("jexbh"), b: imageId("jexbh"), kind: "same", captions: true, clip: true },
  ],
} as const;

export type EvalMethod = "captions" | "clip";

export function evalScore(method: EvalMethod) {
  const pairs = WORKFLOW_EVAL.pairs;
  return { right: pairs.filter((p) => p[method]).length, total: pairs.length };
}
