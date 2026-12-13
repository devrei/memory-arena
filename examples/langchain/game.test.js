import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { configureTracing } from "./tracing.js";
import { createHash } from "node:crypto";

for (const name of ["LANGSMITH_TRACING", "LANGSMITH_TRACING_V2", "LANGCHAIN_TRACING", "LANGCHAIN_TRACING_V2"]) {
  process.env[name] = "false";
}
const { FakeToolCallingModel } = await import("langchain");
const { gameAdapter, gameAgent, gameTools, playGame } = await import("./game.js");
const { BaseChatModel } = await import("@langchain/core/language_models/chat_models");
const { AIMessage } = await import("@langchain/core/messages");
const { LocalAnalytics, saveAnalytics } = await import("./recording.js");

test("tracing requires opt-in and a key, even when inherited flags are set", () => {
  const env = {
    LANGSMITH_TRACING: "true",
    LANGSMITH_TRACING_V2: "true",
    LANGCHAIN_TRACING: "true",
    LANGCHAIN_TRACING_V2: "true",
  };
  configureTracing(false, "memory-arena-langchain", env);
  assert.ok(Object.values(env).every((value) => value === "false"));
  assert.throws(() => configureTracing(true, "memory-arena-langchain", env), /LANGSMITH_API_KEY/);
  env.LANGSMITH_API_KEY = "test-key";
  configureTracing(true, "memory-arena-langchain", env);
  assert.equal(env.LANGSMITH_TRACING, "true");
  assert.equal(env.LANGSMITH_PROJECT, "memory-arena-langchain");
});

test("LangChain agent plays through the real MCP game without seeing the answer key", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "memory-langchain-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const keyPath = fileURLToPath(new URL("../../assets/images/images.json", import.meta.url));
  const key = JSON.parse(await readFile(keyPath, "utf8"));
  await writeFile(path.join(dir, "run.json"), JSON.stringify({
    recordedAt: "2026-01-01T00:00:00Z",
    models: "synthetic test",
    results: key.images.map((image, index) => ({ image: image.id, caption: `Synthetic picture ${index + 1}` })),
  }));
  const adapter = gameAdapter(dir, path.join(dir, "games"));
  t.after(() => adapter.close());
  const tools = gameTools(await adapter.listTools());
  const start = await tools.new_game.invoke({ cards: 30, seed: 1, player: "test" });
  assert.match(start, /30 cards/);
  const model = new FakeToolCallingModel({
    toolCalls: [[{ name: "flip", args: { position: 1 }, id: "1" }], []],
  });
  const result = await gameAgent(model, tools).invoke(
    { messages: [{ role: "user", content: start }] },
    { maxConcurrency: 1 },
  );
  const flipped = result.messages.find((message) => message._getType() === "tool").text;
  assert.match(flipped, /Synthetic picture/);
  assert.ok(!key.images.some((image) => flipped.includes(image.id)));
  assert.match(await tools.board.invoke({}), /Pairs found: 0 of 15/);

  await tools.new_game.invoke({ cards: 30, seed: 1, player: "test" });
  const positions = new Map();
  for (let position = 1; position <= 30; position++) {
    const result = await tools.flip.invoke({ position });
    const caption = result.match(/Synthetic picture \d+/)?.[0];
    assert.ok(caption, `missing caption for position ${position}`);
    positions.set(caption, [...(positions.get(caption) || []), position]);
  }
  assert.equal(positions.size, 15);
  const moves = [...positions.values()].flat();
  assert.equal(moves.length, 30);
  await tools.new_game.invoke({ cards: 30, seed: 1, player: "test" });

  class ScriptedPlayer extends BaseChatModel {
    index = 0;
    paused = false;
    sawHistoryAfterPause = false;
    _llmType() { return "scripted-player"; }
    bindTools() { return this; }
    async _generate(messages) {
      if (this.paused && messages.some((message) => message.text.includes("The game is not finished."))) {
        this.sawHistoryAfterPause = messages.some((message) => message._getType() === "tool" && message.text.includes("Synthetic picture"));
      }
      if (this.index === 5 && !this.paused) {
        this.paused = true;
        const message = new AIMessage("I will stop here.");
        return { generations: [{ text: message.text, message }] };
      }
      const position = moves[this.index++];
      const message = position === undefined
        ? new AIMessage("Finished.")
        : new AIMessage({
          content: "",
          tool_calls: [{ name: "flip", args: { position }, id: String(this.index), type: "tool_call" }],
        });
      return { generations: [{ text: message.text, message }] };
    }
  }
  const analytics = new LocalAnalytics();
  const resumed = [];
  const player = new ScriptedPlayer({});
  const played = await playGame(player, tools, start, analytics, (attempt) => resumed.push(attempt));
  assert.equal(played.complete, true);
  assert.deepEqual(resumed, [1]);
  assert.equal(player.sawHistoryAfterPause, true);
  assert.match(await tools.board.invoke({}), /Pairs found: 15 of 15/);
  const saved = await saveAnalytics(path.join(dir, "games"), analytics);
  const data = JSON.parse(await readFile(saved.destination, "utf8"));
  const hash = createHash("sha256").update(await readFile(saved.replay)).digest("hex");
  assert.equal(data.replaySha256, hash);
  assert.equal(data.events.filter((event) => event.kind === "model").length, 32);
  assert.equal(data.events.filter((event) => event.name === "flip").length, 30);
  assert.ok(data.events.every((event) => event.status === "ok" && event.durationMs >= 0));
  assert.doesNotMatch(JSON.stringify(data), /Synthetic picture/);

  await tools.new_game.invoke({ cards: 30, seed: 1, player: "test" });
  const stalled = new LocalAnalytics();
  const stopped = await playGame(new FakeToolCallingModel({ toolCalls: [[], []] }), tools, start, stalled);
  assert.equal(stopped.complete, false);
  assert.match(stopped.reason, /stopped/);
  assert.equal(stalled.events.filter((event) => event.kind === "model").length, 2);

  const refused = new LocalAnalytics();
  await playGame(new FakeToolCallingModel({
    toolCalls: [[{ name: "flip", args: { position: 99 }, id: "invalid" }], [], []],
  }), tools, start, refused);
  assert.equal(refused.events.find((event) => event.name === "flip").status, "error");

  const twoDifferentPositions = [...positions.values()].slice(0, 2).map((pair) => pair[0]);
  class LimitPlayer extends BaseChatModel {
    index = 0;
    _llmType() { return "limit-player"; }
    bindTools() { return this; }
    async _generate() {
      this.index++;
      const message = this.index === 98
        ? new AIMessage("Stopping briefly.")
        : new AIMessage({
          content: "",
          tool_calls: [{ name: "flip", args: { position: twoDifferentPositions[this.index % 2] }, id: String(this.index), type: "tool_call" }],
        });
      return { generations: [{ text: message.text, message }] };
    }
  }
  await tools.new_game.invoke({ cards: 30, seed: 1, player: "test" });
  const limited = new LocalAnalytics();
  await assert.rejects(playGame(new LimitPlayer({}), tools, start, limited), /limit/i);
  assert.equal(limited.events.filter((event) => event.kind === "model").length, 100);
});

test("missing game tools are reported", () => {
  assert.throws(() => gameTools([]), /missing new_game/);
});
