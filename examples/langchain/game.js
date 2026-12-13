import { MCPAdapter } from "@langchain/mcp-adapters";
import { createAgent, modelCallLimitMiddleware, toolCallLimitMiddleware } from "langchain";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));

// The Go engine holds the answer key; MCP exposes only the game tools.
export function gameAdapter(
  visionDir = path.join(root, "data", "vision"),
  outputDir = path.join(root, "data", "agent-runs"),
) {
  return new MCPAdapter({
    prefixToolNameWithServerName: false,
    servers: {
      memory: {
        command: "go",
        cwd: path.join(root, "engine"),
        args: [
          "run", "./cmd/mcp",
          "-key", path.join(root, "assets", "images", "images.json"),
          "-vision", visionDir,
          "-out", outputDir,
        ],
      },
    },
  });
}

export function gameTools(tools) {
  const named = Object.fromEntries(tools.map((item) => [item.name, item]));
  for (const name of ["new_game", "board", "flip"]) {
    if (!named[name]) throw new Error(`Memory Arena MCP server is missing ${name}.`);
  }
  return named;
}

export function gameAgent(model, tools, { modelLimit = 100, toolLimit = 160 } = {}) {
  return createAgent({
    model,
    // The CLI deals once; the model cannot replace the game in progress.
    tools: [tools.board, tools.flip],
    systemPrompt: [
      "Play the Memory Arena game already dealt for you.",
      "Flip one card at a time and remember each revealed description and position.",
      "Match all pairs. Do not claim the game is complete unless the board says so.",
    ].join(" "),
    middleware: [
      modelCallLimitMiddleware({ runLimit: modelLimit, exitBehavior: "error" }),
      toolCallLimitMiddleware({ runLimit: toolLimit, exitBehavior: "error" }),
    ],
  });
}

// A model may reply in text before the game is over. Keep its conversation
// and ask it to continue, without resetting the overall call limits.
export async function playGame(model, tools, start, analytics, onResume = () => {}) {
  let messages = [{ role: "user", content: `${start}\nPlay the game.` }];
  let nudges = 0;
  let noProgress = 0;
  let previousFlips = 0;
  let lastMessage = "";
  let board = "";

  while (true) {
    const models = analytics.events.filter((event) => event.kind === "model").length;
    const calls = analytics.events.filter((event) => event.kind === "tool").length;
    if (models >= 100 || calls >= 160) return { board, lastMessage, complete: false, reason: "call limit reached" };
    const agent = gameAgent(model, tools, { modelLimit: 100 - models, toolLimit: 160 - calls });
    const result = await agent.invoke(
      { messages },
      { recursionLimit: 1000, maxConcurrency: 1, callbacks: [analytics] },
    );
    lastMessage = result.messages.at(-1).text;
    board = await tools.board.invoke({});
    if (board.includes("Pairs found: 15 of 15.")) return { board, lastMessage, complete: true };

    const flips = analytics.events.filter((event) => event.name === "flip" && event.status === "ok").length;
    noProgress = flips > previousFlips ? 0 : noProgress + 1;
    previousFlips = flips;
    if (nudges >= 3 || noProgress >= 2) {
      return { board, lastMessage, complete: false, reason: "the player stopped before finishing" };
    }
    nudges++;
    onResume(nudges);
    messages = [
      ...result.messages,
      { role: "user", content: `${board}\nThe game is not finished. Continue by calling flip for one card at a time.` },
    ];
  }
}
