import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureTracing } from "./tracing.js";

configureTracing(false, "memory-arena-langchain");
const { BaseChatModel } = await import("@langchain/core/language_models/chat_models");
const { AIMessage } = await import("@langchain/core/messages");
const { gameAdapter, gameAgent, gameTools } = await import("./game.js");
const { LocalAnalytics, saveAnalytics } = await import("./recording.js");

const root = fileURLToPath(new URL("../../", import.meta.url));
const visionDir = await mkdtemp(path.join(os.tmpdir(), "memory-arena-demo-"));
try {
  const key = JSON.parse(await readFile(path.join(root, "assets/images/images.json"), "utf8"));
  await writeFile(path.join(visionDir, "captions.json"), JSON.stringify({
    recordedAt: new Date().toISOString(),
    models: "Synthetic demo captions",
    results: key.images.map((image, index) => ({ image: image.id, caption: `Demo picture ${index + 1}` })),
  }));

  // Discover positions only through the same flips available to a player.
  const discovery = gameAdapter(visionDir, "");
  const pairs = new Map();
  try {
    const tools = gameTools(await discovery.listTools());
    await tools.new_game.invoke({ cards: 30, seed: 1, player: "Scripted demo" });
    for (let position = 1; position <= 30; position++) {
      const result = await tools.flip.invoke({ position });
      const caption = result.match(/Demo picture \d+/)?.[0];
      if (!caption) throw new Error(`Missing demo caption for card ${position}.`);
      pairs.set(caption, [...(pairs.get(caption) || []), position]);
    }
  } finally {
    await discovery.close();
  }
  if (pairs.size !== 15 || [...pairs.values()].some((positions) => positions.length !== 2)) {
    throw new Error("The demo did not find 15 pairs.");
  }
  const moves = [...pairs.values()].flat();

  class ScriptedPlayer extends BaseChatModel {
    index = 0;
    _llmType() { return "scripted-demo"; }
    bindTools() { return this; }
    async _generate() {
      const position = moves[this.index++];
      const message = position === undefined
        ? new AIMessage("Scripted demo finished.")
        : new AIMessage({
          content: "",
          tool_calls: [{ name: "flip", args: { position }, id: String(this.index), type: "tool_call" }],
        });
      return { generations: [{ text: message.text, message }] };
    }
  }

  const outputRoot = path.join(root, "data", "agent-runs");
  await mkdir(outputRoot, { recursive: true });
  const runDir = await mkdtemp(path.join(outputRoot, "langchain-demo-"));
  const adapter = gameAdapter(visionDir, runDir);
  const analytics = new LocalAnalytics();
  try {
    const tools = gameTools(await adapter.listTools());
    const start = await tools.new_game.invoke({ cards: 30, seed: 1, player: "Scripted demo (not AI)" });
    await gameAgent(new ScriptedPlayer({}), tools).invoke(
      { messages: [{ role: "user", content: start }] },
      { recursionLimit: 200, maxConcurrency: 1, callbacks: [analytics] },
    );
    if (!(await tools.board.invoke({})).includes("Pairs found: 15 of 15.")) {
      throw new Error("The scripted demo did not finish.");
    }
  } finally {
    await adapter.close();
  }
  const saved = await saveAnalytics(runDir, analytics, "scripted-demo");
  if (!saved.replay) throw new Error("The scripted demo replay was not saved.");
  console.log("Scripted demonstration, not a real AI model.");
  console.log(`Replay: ${saved.replay}`);
  console.log(`Analytics: ${saved.destination}`);
} finally {
  await rm(visionDir, { recursive: true, force: true });
}
