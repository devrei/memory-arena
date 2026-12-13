# Memory Arena

Memory Arena is an observable AI evaluation built around the card-matching
game. An agent sees each revealed card through a vision model, remembers the
description it received and chooses what to flip next. Because the engine
keeps the hidden answer key, it can trace wasted turns to vision, memory or
strategy instead of reporting only a final score.

**See it:** [watch the recorded games](https://devrei.github.io/memory-arena/).

The static, multilingual replay viewer includes recorded 30-, 50- and
100-card games by two baselines: a random bot that remembers nothing and a
perfect-memory bot that never forgets. Replays can be stepped through one
flip at a time in English, Spanish or Korean.

## How it works

1. The Go engine deals pairs from the committed image set and keeps their
   identities private.
2. A player chooses a numbered card. The vision step receives only its pixels,
   never the file name or answer-key label.
3. The player receives the vision description and uses its own memory to pick
   the next card.
4. The engine validates every move and saves a deterministic replay.

The engine includes random and perfect-memory baselines, a local Ollama agent,
a Roboflow vision client with a credit ledger, and an MCP server that lets an
MCP client play through checked tools. The website is a React Router static
build; it needs no application server after deployment.

## Run it

You need Go 1.25 or later and Node.js 22 or later.

Run the engine tests and generate a baseline replay:

```sh
cd engine
go test ./...
go run ./cmd/play -cards 30 -seed 1 -player memory -out ../replays
```

Run the replay viewer:

```sh
cd web
npm ci
npm run dev
```

The local address is printed by React Router. To check the production build:

```sh
npm run typecheck
npm test
npm run build
```

## AI players

The vision command uses the settings in `.env`; copy `.env.example` and add
your own Roboflow configuration. The credit limit is checked before every
request. API keys, generated vision runs and agent logs are ignored by Git.

From `engine/`, describe one image or the full deck:

```sh
go run ./cmd/vision -image n9s79
go run ./cmd/vision -all
```

After a saved vision run exists, a local Ollama model can play:

```sh
go run ./cmd/agent -cards 30 -seed 1 -model gpt-oss:20b
```

To play from an MCP client such as Claude Code:

```sh
go build -o bin/memory-mcp ./cmd/mcp
claude mcp add memory-arena -- "$PWD/bin/memory-mcp"
```

The answer key remains inside the engine. A model receives only the card
descriptions produced by the vision step and the results of its own moves.

### Optional LangChain and LangSmith example

[`examples/langchain/`](examples/langchain/) runs a separate LangChain agent
against the existing local MCP game. It uses Ollama and a saved vision run:
the model sees only the board and captions for cards it flips, not the answer
key. Go, Node.js 20.10 or later, Ollama, a tool-capable model, and a complete
saved vision run are required. To create a vision run, see the vision command
above; Roboflow requests use credits.

```sh
cd examples/langchain
npm ci
OLLAMA_MODEL=gpt-oss:20b npm start
npm test
```

The example deals a 30-card game with seed 1 and limits model and tool calls.
It reports the actual final board rather than relying on the model's claim.
Completed games are saved under `data/agent-runs`; an unfinished game is not
saved when this example exits. Models may fail to follow the rules or complete
the game, and a game can take many local model calls. The automated test uses
synthetic captions and a fake model, without requiring Ollama or Roboflow.

LangSmith tracing is **off by default**, even if tracing is enabled in the
shell. To opt in for a run, set `LANGSMITH_API_KEY` securely in your
environment, then run `npm start -- --trace`. Never commit the key. Traces can
include model messages, card captions, and tool inputs and outputs sent to
LangSmith; use only data you are comfortable sharing. The answer key itself
is not sent. The default LangSmith project is `memory-arena-langchain` and can
be changed with `LANGSMITH_PROJECT`. LangSmith usage limits and any
model-provider charges are separate.

## Repository layout

- `engine/` — game rules, bots, AI integrations, MCP server and Go tests
- `web/` — static React Router replay viewer and TypeScript tests
- `assets/images/` — committed WebP card art and the private-to-the-engine
  answer key
- `replays/` — deterministic recorded games shown by the website

GitHub Actions runs the Go and web checks on every push and pull request.

Project-authored code and documentation are licensed under the
[MIT licence](LICENSE). The vision workflow calls third-party models through
Roboflow Serverless; those models and the hosted service retain their own
licences and terms. No model weights are distributed in this repository. See
[Third-party notices](THIRD_PARTY_NOTICES.md) for the exact models and scope.
