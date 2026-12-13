import { imageId, type ImageId } from "./images.ts";
import type { Replay, Turn, Vision } from "./replay.ts";

type Event = {
  kind: "model" | "tool";
  name: "model" | "flip" | "board" | "other";
  durationMs: number | null;
  status: "ok" | "error" | "incomplete";
};

export type Analytics = { version: 1; source: "model" | "scripted-demo"; replaySha256: string; events: Event[] };

export function summarizeAnalytics(events: Analytics["events"]) {
  const names = ["model", "flip", "board", "other"] as const;
  return {
    models: events.filter((event) => event.kind === "model").length,
    tools: events.filter((event) => event.kind === "tool").length,
    errors: events.filter((event) => event.status === "error").length,
    durations: names.map((name) => {
      const calls = events.filter((event) => event.name === name);
      const timed = calls.filter((event) => event.durationMs !== null);
      return {
        name,
        calls: calls.length,
        timed: timed.length,
        totalMs: timed.reduce((sum, event) => sum + (event.durationMs ?? 0), 0),
      };
    }).filter((group) => group.calls > 0),
  };
}

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown): value is number => Number.isSafeInteger(value);

/** Validate a local replay before using it as a board, without uploading it. */
export function parseLocalReplay(value: unknown, images: ReadonlySet<string>): Replay {
  if (!object(value) || value.format !== 1 || !object(value.size) || !object(value.player)) {
    throw new Error("Invalid replay format");
  }
  const { cards, cols, rows } = value.size;
  if (!integer(cards) || !integer(cols) || !integer(rows) ||
      ![[30, 6, 5], [50, 10, 5], [100, 10, 10]].some(([c, x, y]) => cards === c && cols === x && rows === y)) {
    throw new Error("Invalid board size");
  }
  if (!integer(value.seed) || value.seed < 0 || typeof value.recordedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value.recordedAt) || !Array.isArray(value.layout) ||
      value.layout.length !== cards || !Array.isArray(value.turns)) {
    throw new Error("Invalid replay details");
  }
  const layout: ImageId[] = [];
  const counts = new Map<string, number>();
  for (const id of value.layout) {
    if (typeof id !== "string" || !images.has(id)) throw new Error("Unknown card image");
    layout.push(imageId(id));
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  if ([...counts.values()].some((count) => count !== 2)) throw new Error("Invalid card pairs");
  const found = new Set<number>();
  const turns: Turn[] = [];
  for (const turn of value.turns) {
    if (!object(turn) || !integer(turn.first) || !integer(turn.second) ||
        turn.first < 1 || turn.first > cards || turn.second < 1 || turn.second > cards ||
        turn.first === turn.second || found.has(turn.first) || found.has(turn.second) ||
        typeof turn.match !== "boolean" ||
        turn.match !== (layout[turn.first - 1] === layout[turn.second - 1])) {
      throw new Error("Invalid turn");
    }
    if (turn.match) { found.add(turn.first); found.add(turn.second); }
    turns.push({ first: turn.first, second: turn.second, match: turn.match });
  }
  if (found.size !== cards) throw new Error("Replay is not complete");

  const player = value.player;
  const base = { format: 1 as const, size: { cards, cols, rows }, seed: value.seed, recordedAt: value.recordedAt, layout, turns };
  if (player.kind === "bot" && (player.name === "random" || player.name === "perfect-memory") &&
      player.via === undefined && value.vision === undefined) {
    return { ...base, player: { kind: "bot", name: player.name } };
  }
  if (player.kind !== "agent" || typeof player.name !== "string" || !player.name ||
      (player.via !== "ollama" && player.via !== "mcp") || !object(value.vision) ||
      typeof value.vision.models !== "string" || typeof value.vision.recordedAt !== "string" ||
      !object(value.vision.captions)) throw new Error("Invalid player or vision data");
  const captions: Record<ImageId, string> = {};
  for (const id of layout) {
    const caption = value.vision.captions[id];
    if (typeof caption !== "string" || !caption) throw new Error("Missing vision caption");
    captions[id] = caption;
  }
  const vision: Vision = { models: value.vision.models, recordedAt: value.vision.recordedAt, captions };
  return { ...base, player: { kind: "agent", name: player.name, via: player.via }, vision };
}

export function parseAnalytics(value: unknown, replaySha256: string): Analytics {
  if (!object(value) || value.version !== 1 || (value.source !== "model" && value.source !== "scripted-demo") ||
      value.replaySha256 !== replaySha256 ||
      !/^[0-9a-f]{64}$/.test(replaySha256) || !Array.isArray(value.events) || value.events.length > 500) {
    throw new Error("Analytics do not match this replay");
  }
  const events: Event[] = value.events.map((event) => {
    if (!object(event) || (event.kind !== "model" && event.kind !== "tool") ||
        (event.name !== "model" && event.name !== "flip" && event.name !== "board" && event.name !== "other") ||
        (event.kind === "model") !== (event.name === "model") ||
        (event.status !== "ok" && event.status !== "error" && event.status !== "incomplete") ||
        (event.status === "incomplete" ? event.durationMs !== null :
          typeof event.durationMs !== "number" || !Number.isFinite(event.durationMs) || event.durationMs < 0)) {
      throw new Error("Invalid analytics event");
    }
    const durationMs = event.durationMs;
    if (durationMs !== null && typeof durationMs !== "number") throw new Error("Invalid event duration");
    return { kind: event.kind, name: event.name, status: event.status, durationMs };
  });
  return { version: 1, source: value.source, replaySha256, events };
}

export async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
