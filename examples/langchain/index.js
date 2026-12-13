import { configureTracing } from "./tracing.js";

const args = process.argv.slice(2);
const trace = args[0] === "--trace";
if (trace) args.shift();
if (args.length) throw new Error("Usage: npm start -- [--trace]");
configureTracing(trace, "memory-arena-langchain");

const { ChatOllama } = await import("@langchain/ollama");
const { gameAdapter, gameAgent, gameTools } = await import("./game.js");
const modelName = process.env.OLLAMA_MODEL || "gpt-oss:20b";
const adapter = gameAdapter();
try {
  const tools = gameTools(await adapter.listTools());
  const start = await tools.new_game.invoke({ cards: 30, seed: 1, player: modelName });
  console.log(start);
  const agent = gameAgent(new ChatOllama({ model: modelName, temperature: 0 }), tools);
  try {
    const result = await agent.invoke(
      { messages: [{ role: "user", content: `${start}\nPlay the game.` }] },
      { recursionLimit: 250, maxConcurrency: 1 },
    );
    console.log(`\nAssistant: ${result.messages.at(-1).text}`);
  } finally {
    const board = await tools.board.invoke({});
    console.log(`\nFinal board:\n${board}`);
    if (!board.includes("Pairs found: 15 of 15.")) {
      console.error("The game did not finish.");
      process.exitCode = 1;
    }
  }
} finally {
  await adapter.close();
}
