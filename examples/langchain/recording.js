import { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";

// Record timings and outcomes only, never prompts, model output, or tool data.
export class LocalAnalytics extends BaseCallbackHandler {
  name = "local-analytics";
  events = [];
  pending = new Map();

  constructor() {
    super({ _awaitHandler: true });
  }

  start(kind, name, id) {
    const event = { kind, name, durationMs: null, status: "incomplete" };
    this.events.push(event);
    this.pending.set(id, { event, started: performance.now() });
  }

  finish(id, status) {
    const pending = this.pending.get(id);
    if (!pending) return;
    pending.event.durationMs = Math.max(0, Math.round(performance.now() - pending.started));
    pending.event.status = status;
    this.pending.delete(id);
  }

  handleChatModelStart(_model, _messages, id) { this.start("model", "model", id); }
  handleLLMStart(_model, _prompts, id) { this.start("model", "model", id); }
  handleLLMEnd(_output, id) { this.finish(id, "ok"); }
  handleLLMError(_error, id) { this.finish(id, "error"); }
  handleToolStart(_tool, _input, id, _parent, _tags, _metadata, name) {
    this.start("tool", name === "flip" || name === "board" ? name : "other", id);
  }
  handleToolEnd(output, id) { this.finish(id, output?.status === "error" ? "error" : "ok"); }
  handleToolError(_error, id) { this.finish(id, "error"); }
}

// Each CLI run has its own output directory, so no other game's replay can match.
export async function saveAnalytics(runDir, analytics, source = "model") {
  if (source !== "model" && source !== "scripted-demo") throw new Error("Invalid analytics source.");
  const entries = await readdir(runDir, { withFileTypes: true });
  const replays = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(runDir, entry.name);
    const files = await readdir(dir);
    if (files.includes("replay.json")) replays.push(path.join(dir, "replay.json"));
  }
  if (replays.length > 1) throw new Error("More than one replay was saved for this LangChain run.");
  const replay = replays[0];
  const replaySha256 = replay ? createHash("sha256").update(await readFile(replay)).digest("hex") : null;
  const destination = path.join(replay ? path.dirname(replay) : runDir, "langchain-analytics.json");
  await writeFile(destination, `${JSON.stringify({ version: 1, source, replaySha256, events: analytics.events }, null, 2)}\n`, {
    mode: 0o600,
    flag: "wx",
  });
  return { destination, replay };
}
