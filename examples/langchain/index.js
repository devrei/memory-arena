import { configureTracing } from "./tracing.js";
import { mkdir, mkdtemp } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const trace = args[0] === "--trace";
if (trace) args.shift();
if (args.length) throw new Error("Usage: npm start -- [--trace]");
configureTracing(trace, "memory-arena-langchain");

// Configure tracing before loading LangChain so inherited flags cannot opt in.
const { ChatOllama } = await import("@langchain/ollama");
const { gameAdapter, gameTools, playGame } = await import("./game.js");
const { LocalAnalytics, saveAnalytics } = await import("./recording.js");
const modelName = process.env.OLLAMA_MODEL || "gpt-oss:20b";
const outputRoot = fileURLToPath(new URL("../../data/agent-runs/", import.meta.url));
await mkdir(outputRoot, { recursive: true });
const runDir = await mkdtemp(path.join(outputRoot, "langchain-"));
const analytics = new LocalAnalytics();
const adapter = gameAdapter(undefined, runDir);
try {
  const tools = gameTools(await adapter.listTools());
  const start = await tools.new_game.invoke({ cards: 30, seed: 1, player: modelName });
  console.log(start);
  try {
    const result = await playGame(
      new ChatOllama({ model: modelName, temperature: 0, numCtx: 32768 }),
      tools,
      start,
      analytics,
      (attempt) => console.log(`\nThe game is not over; asking the player to continue (${attempt}/3).`),
    );
    console.log(`\nAssistant: ${result.lastMessage}`);
    if (!result.complete) console.error(`The game did not finish: ${result.reason}.`);
  } finally {
    // The engine's board, not the model's answer, determines completion.
    const board = await tools.board.invoke({});
    console.log(`\nFinal board:\n${board}`);
    if (!board.includes("Pairs found: 15 of 15.")) {
      console.error("The game did not finish.");
      process.exitCode = 1;
    }
  }
} finally {
  try {
    await adapter.close();
  } finally {
    const saved = await saveAnalytics(runDir, analytics);
    console.log(`\nLocal analytics: ${saved.destination}`);
    console.log(saved.replay ? `Replay: ${saved.replay}` : "No completed replay was saved.");
    if (!saved.replay) process.exitCode = 1;
  }
}
