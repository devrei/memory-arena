// Reads the answer key at build time (loaders only). It is for the people
// reading the site; no model ever sees it.
import { readFileSync } from "node:fs";
import path from "node:path";

import type { AnswerKey } from "./images.ts";

export function readAnswerKey(): AnswerKey {
  // Builds run from web/, so the repo root is one level up.
  const file = path.join(process.cwd(), "..", "assets", "images", "images.json");
  return JSON.parse(readFileSync(file, "utf8")) as AnswerKey;
}
