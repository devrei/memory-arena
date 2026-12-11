// Reads the Roboflow workflow definition at build time (loaders only), so
// the page shows exactly the file the engine sends with every request.
import { readFileSync } from "node:fs";
import path from "node:path";

export const WORKFLOW_SOURCE = "https://github.com/devrei/memory-arena/blob/main/engine/vision/workflow.json";

export function readWorkflow(): string {
  // Builds run from web/, so the repo root is one level up.
  return readFileSync(path.join(process.cwd(), "..", "engine", "vision", "workflow.json"), "utf8").trim();
}
