# Third-party models and hosted services

Memory Arena's project-authored code, workflow definition, documentation and
website are released under the repository's [MIT licence](LICENSE). That licence
does not relicense third-party models, model weights, hosted services or external
AI clients.

This notice records the models and services named by the project. Memory Arena
does not distribute their model weights.

## Roboflow Workflows and Serverless API

The project sends card pixels to a project-authored Roboflow Workflow through
Roboflow's Serverless API. The committed workflow definition is
[`engine/vision/workflow.json`](engine/vision/workflow.json). It selects Roboflow
workflow blocks but does not contain or redistribute Roboflow service code.

Use of the hosted service is governed by:

- [Roboflow Terms of Service](https://roboflow.com/terms)
- [Roboflow model licensing](https://roboflow.com/licensing)
- [Roboflow model-license documentation](https://docs.roboflow.com/models/model-licenses)

Recorded captions, embeddings and evaluation results in this repository are
outputs generated for the project through that service. The repository does not
provide access to Roboflow, resell its service or include a Roboflow API key.

## OpenAI CLIP ViT-B/32

The workflow uses `roboflow_core/clip@v1` with the `ViT-B-32` checkpoint to
produce image embeddings.

- Upstream project: [openai/CLIP](https://github.com/openai/CLIP)
- Upstream licence: [MIT](https://github.com/openai/CLIP/blob/main/LICENSE)
- Roboflow model documentation: [CLIP](https://docs.roboflow.com/models/supported-models/clip)

Memory Arena calls this model through Roboflow Serverless. It does not include
the CLIP package or weights.

## Microsoft Florence-2-base

The workflow uses `roboflow_core/florence_2@v2` with `florence-2-base` and the
detailed-caption task to describe each card.

- Upstream model: [microsoft/Florence-2-base](https://huggingface.co/microsoft/Florence-2-base)
- Upstream licence: MIT, as identified by the upstream model card
- Roboflow model documentation: [Florence 2](https://docs.roboflow.com/models/supported-models/florence-2)

Memory Arena calls this model through Roboflow Serverless. It does not include
Florence-2 source code or weights.

## External game-playing models and clients

Memory Arena can ask a model installed by the user through Ollama to play a game,
or expose the game to an external MCP client. Those applications and models are
not bundled with this repository. Users are responsible for the licences and
terms of the models and clients they choose. Recorded replays identify the model
or client as described in the replay itself; naming one does not redistribute or
license it.

## No endorsement

Roboflow, Microsoft, OpenAI, Ollama and the providers of external MCP clients are
not affiliated with and do not endorse Memory Arena. Their names and trademarks
identify the tools and models used to produce or replay the documented results.

Licence and service links were reviewed on December 11, 2026. Their terms may
change; review the linked sources before changing deployment mode or bundling
third-party software or model weights.
