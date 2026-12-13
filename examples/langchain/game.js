import { MCPAdapter } from "@langchain/mcp-adapters";
import { createAgent, modelCallLimitMiddleware, toolCallLimitMiddleware } from "langchain";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));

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

export function gameAgent(model, tools) {
  return createAgent({
    model,
    tools: [tools.board, tools.flip],
    systemPrompt: [
      "Play the Memory Arena game already dealt for you.",
      "Flip one card at a time and remember each revealed description and position.",
      "Match all pairs. Do not claim the game is complete unless the board says so.",
    ].join(" "),
    middleware: [
      modelCallLimitMiddleware({ runLimit: 100, exitBehavior: "error" }),
      toolCallLimitMiddleware({ runLimit: 160, exitBehavior: "error" }),
    ],
  });
}
