# Knowledge Graph

Local-first, multi-subject interactive knowledge graph application for learning any topic from first principles.

## Architecture

- **Reusable Engine (`src/`):** Subject-agnostic React + TypeScript + Vite workspace with an infinite SVG canvas, Folio reading panel, category DAG filtering, personal tag editing, guided learning paths, and automatic compound grouped layout (`elkjs`).
- **Built-in Demo Dataset (`demo/ml-llm/`):** The Machine Learning & Large Language Models dataset is the only dataset persisted in git, paired with its optional interactive labs extension (`src/extensions/ml-llm/`).
- **Local User Datasets & State (`~/.knowledge-graph/`):** All user-created knowledge graphs and learner state are stored locally outside the git repository (overridable via `KG_DATA_DIR`):
  - `~/.knowledge-graph/graphs/<slug>/` — local subject datasets (`subject.json`, `concepts.json`, `relationships.json`, `taxonomy.json`, optional `learning-path.json` & `layout.json`)
  - `~/.knowledge-graph/state/` — disk-backed preferences and per-graph learner state (personal tags, guided path progress)
- **Companion Initialization Skill (`skills/init-knowledge-graph/SKILL.md`):** Instructions for an AI agent to research a new topic, scaffold a canonical dataset in `~/.knowledge-graph/graphs/<slug>/`, and validate it with the CLI.

## Design Document

See [docs/design.md](docs/design.md) for the living design record (decisions D01–D14, schema rules, and open questions).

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
