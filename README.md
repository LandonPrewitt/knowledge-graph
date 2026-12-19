# My Mind Map

Local-first, multi-subject interactive mind map application for learning any topic from first principles.

## Choosing a node’s meaning and structure

In the side panel, choose what the node represents and whether it can contain other nodes, then save.

| Meaning | Single item | Group |
| --- | --- | --- |
| **Concept** — a general idea or category | Machine learning | Research methods, containing ideas and examples |
| **Thing** — a specific person, organization, place, or object | Ada Lovelace | OpenAI, containing people and research topics |

Either kind of group can contain concepts, things, and nested groups. Changing a node’s meaning leaves its contents and parent in place. Existing nodes default to Concept and keep their original structure.

## Node appearance

Open **Node appearance** to style Concepts and Things separately across your maps. Concepts start with a small constellation over contour lines. Things start with a cube over a square grid. Both keep the name centered.

Choose **None** for either the icon or the texture to use just one, or turn both off. You can also combine them with different borders, shapes, fills, colors, and labels. These preferences change how nodes look without changing what they represent.

## Architecture

- **Reusable Engine (`src/`):** Subject-agnostic React + TypeScript + Vite workspace with an infinite SVG canvas, Folio reading panel, category DAG filtering, personal tag editing, guided learning paths, and automatic compound grouped layout (`elkjs`).
- **Built-in Demo Dataset (`demo/ml-llm/`):** The Machine Learning & Large Language Models dataset is the only dataset persisted in git, paired with its optional interactive labs extension (`src/extensions/ml-llm/`).
- **Local User Datasets & State (`~/.knowledge-graph/`):** All user-created mind maps and learner state are stored locally outside the git repository (overridable via `KG_DATA_DIR`):
  - `~/.knowledge-graph/graphs/<slug>/` — local subject datasets (`subject.json`, `concepts.json`, `relationships.json`, `taxonomy.json`, optional `learning-path.json` & `layout.json`)
  - `~/.knowledge-graph/state/` — disk-backed preferences and per-map learner state (personal tags, guided path progress)
- **Companion Initialization Skill (`skills/init-mind-map/SKILL.md`):** Instructions for an AI agent to research a new topic, scaffold a canonical dataset in `~/.knowledge-graph/graphs/<slug>/`, and validate it with the CLI.

## Design Document

See [docs/design.md](docs/design.md) for the living design record (decisions D01–D15, schema rules, and open questions).

## Getting Started

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — start the Vite dev server (with local `~/.knowledge-graph/` disk API)
- `npm run build` — typecheck and build for production (static fallback bundles `demo/ml-llm/`)
- `npm run preview` — preview the production build (with local disk API)
- `npm run typecheck` — run TypeScript typechecking
- `npm run validate` — validate `demo/` and all local datasets in `~/.knowledge-graph/graphs/`
- `npm run validate -- <slug> [--check-urls]` — validate a specific dataset by slug or path
- `npx tsx scripts/<name>.test.ts` — run one of the test files in `scripts/`

Set `KG_DATA_DIR` to a temporary folder to run the app without touching your own maps. Coding agents should follow [AGENTS.md](AGENTS.md).
