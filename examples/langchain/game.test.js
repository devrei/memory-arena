import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { configureTracing } from "./tracing.js";

for (const name of ["LANGSMITH_TRACING", "LANGSMITH_TRACING_V2", "LANGCHAIN_TRACING", "LANGCHAIN_TRACING_V2"]) {
  process.env[name] = "false";
}
const { FakeToolCallingModel } = await import("langchain");
const { gameAdapter, gameAgent, gameTools } = await import("./game.js");
const { BaseChatModel } = await import("@langchain/core/language_models/chat_models");
const { AIMessage } = await import("@langchain/core/messages");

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
    _llmType() { return "scripted-player"; }
    bindTools() { return this; }
    async _generate() {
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
  await gameAgent(new ScriptedPlayer({}), tools).invoke(
    { messages: [{ role: "user", content: "Play the same game." }] },
    { maxConcurrency: 1, recursionLimit: 200 },
  );
  assert.match(await tools.board.invoke({}), /Pairs found: 15 of 15/);
});

test("missing game tools are reported", () => {
  assert.throws(() => gameTools([]), /missing new_game/);
});
