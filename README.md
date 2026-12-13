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

The example deals a 30-card game with seed 1, requests a 32,768-token Ollama
context window to retain more of the game history, and limits model and tool calls.
It reports the actual final board rather than relying on the model's claim.
If the model stops early, the player can be prompted to continue up to three
times without resetting the overall call limits; it stops sooner if no flips
are made. A model can still fail to complete the game.
Each run saves local LangChain call timings and outcomes under
`data/agent-runs`. A completed game has `replay.json` and
`langchain-analytics.json` in the same folder; the CLI prints their paths.
Analytics contain no prompts, responses, tool arguments, or API keys. An
unfinished run keeps analytics but does not have a replay to view. Models may
fail to follow the rules or complete the game, and a game can take many local
model calls.

The replay dashboard shows call counts, errors, and a chart of recorded time
by call type. The chart sums recorded call durations, including errors; it is
not a measure of total elapsed game time.

To preview the dashboard without Ollama or Roboflow, run `npm run demo` from
`examples/langchain/`. This creates a clearly labeled **scripted demonstration**,
not an AI game, with synthetic captions and measured call timings. To view
either a completed real run or the demo:

1. In `web/`, run `npm ci` and `npm run dev`, then open the shown local URL.
2. Open **Games**, then **Open a local recording**.
3. Select the run's `replay.json`, then its `langchain-analytics.json`.

The browser reads these files locally; it does not upload them. Analytics must
match the exact replay file. Previously recorded games show an unavailable
message; missing analytics do not prove LangChain was not used. Run files under
`data/` are ignored by Git and are not added to the static site automatically.
To include a completed game on the site, copy its replay into `replays/` and
its matching analytics into `replays/analytics/`, using the same filename for
both. Use the engine's replay ID, with a distinct lowercase hyphenated suffix
when another game already uses that ID. These files will be public if the site
is published.

LangSmith tracing is **off by default**, even if tracing is enabled in the
shell. To opt in for a run, set `LANGSMITH_API_KEY` securely in your
environment, then run `npm start -- --trace`. Never commit the key. Traces can
include model messages, card captions, and tool inputs and outputs sent to
LangSmith; use only data you are comfortable sharing. The answer key itself
is not sent. The default LangSmith project is `memory-arena-langchain` and can
be changed with `LANGSMITH_PROJECT`. LangSmith usage limits and any
model-provider charges are separate.

For the code, start with [`index.js`](examples/langchain/index.js) for the CLI,
[`game.js`](examples/langchain/game.js) for the MCP connection and agent,
[`recording.js`](examples/langchain/recording.js) for local analytics, and
[`tracing.js`](examples/langchain/tracing.js) for the opt-in tracing boundary.
[`game.test.js`](examples/langchain/game.test.js) exercises the real game
server with synthetic captions and a scripted player.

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
