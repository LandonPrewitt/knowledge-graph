---
name: init-mind-map
description: Initialize and validate a new local subject dataset for the My Mind Map app in ~/.knowledge-graph/graphs/<slug>/ following the canonical Zod schema and first-principles learning rules.
---

# Initialize a Mind Map Dataset

Use this skill when the user wants to start a new mind map for a subject or topic in the My Mind Map application.

## Storage Rule (Important)

- **Always write user datasets locally outside git:**
  - Default path: `~/.knowledge-graph/graphs/<slug>/`
  - If `KG_DATA_DIR` is set in the environment: `$KG_DATA_DIR/graphs/<slug>/`
- **Never commit user datasets into the `my-mind-map` git repository.** The repo only stores the built-in demo dataset (`demo/ml-llm/`).
- Omit `layout.json` for newly initialized mind maps — the app automatically computes a grouped compound layout (`elkjs`).

## Step 1: Scope the Subject

Before writing files, decide:
- `slug`: lowercase kebab-case identifier (e.g. `music-theory`, `distributed-systems`, `organic-chemistry`).
- `title`, `subtitle`, `scope`, `omissions`, and `learningGoals`.
- **Spatial groups** (typically 3–8 groups answering *"Which part of this subject am I exploring?"*) and optional nested `subgroups` where helpful.

## Step 2: Author the Canonical Files

Create the folder `~/.knowledge-graph/graphs/<slug>/` containing these JSON files (matching `src/schema/*.ts` in the app repo):

### 1. `subject.json`
```json
{
  "schemaVersion": 1,
  "slug": "music-theory",
  "title": "Music Theory Fundamentals",
  "subtitle": "From pitch and intervals to chords, scales, and harmony",
  "scope": "Western tonal music theory fundamentals for beginners.",
  "omissions": ["Counterpoint", "Jazz reharmonization", "Orchestration"],
  "learningGoals": [
    "Explain intervals, scales, and chords from first principles",
    "Trace how melody and harmony interact"
  ],
  "defaultConceptId": "major-triad",
  "groups": [
    {
      "id": "pitch-and-intervals",
      "name": "Pitch & intervals",
      "color": "#54c8ed",
      "subgroups": [
        { "id": "basic-pitch", "name": "Basic pitch" }
      ]
    }
  ]
}
```

### 2. `concepts.json`
Follow these quality rules for every concept:
- **Stable kebab-case `id`** (e.g. `"major-triad"`). All edges, tags, and path steps reference this `id`.
- **Start from zero (D01 & D03):** Write a precise, beginner-readable `definition` (at least 20 chars) that states what kind of thing it is and what distinguishes it. Expand acronyms on first use.
- **Study question (`studyQuestion`):** Include a concise `{ "prompt", "answer" }` that checks or deepens intuition.
- **Authoritative sources (D04):** Link to official documentation, standards bodies, institutional glossaries, or original papers (`status: "verified"`). If a field has no single authoritative online source, explicitly use `{ "status": "unresolved", "note": "..." }` instead of citing an unofficial blog.
- **Direct parent categories only (`parentTags`, D06):** Every tag must complete *"This is a kind of …"* or *"This belongs within the broader field of …"*. Never include the concept itself, narrower concepts, components, peers, or outcomes.
- **Interactive visuals (`visuals`, D16, optional):** A list of ids from `src/visuals/catalog.ts` in the app repo, e.g. `"visuals": ["kv-cache"]`. Groups and subgroups in `subject.json` accept it too. Add one only when an existing visual teaches that exact node; otherwise leave the field out. Don't invent ids: the validator warns about unknown ones.

```json
{
  "concepts": [
    {
      "id": "major-triad",
      "name": "Major triad",
      "aliases": ["Major chord"],
      "groupId": "chords-and-harmony",
      "definition": "A three-note chord built from a root, a major third above it, and a perfect fifth above the root.",
      "studyQuestion": {
        "prompt": "What distinguishes a major triad from a minor triad?",
        "answer": "The middle note sits four semitones above the root (a major third) rather than three semitones (a minor third)."
      },
      "sources": [
        {
          "status": "verified",
          "title": "Triad — Open Music Theory",
          "publisher": "Open Music Theory",
          "kind": "textbook",
          "url": "https://viva.pressbooks.pub/openmusictheory/chapter/triads/"
        }
      ],
      "parentTags": ["triads"]
    }
  ]
}
```

### 3. `relationships.json`
- **Direction (D05):** `"one"` (`from → label → to`), `"both"` (reciprocal influence/feedback loop), or `"none"` (undirected association).
- **Brief `label`** (1–48 chars) that reads naturally as a sentence for `"one"`.
- **Specific `explanation`** (at least 20 chars) teaching *how* or *why* this connection works — never merely restating the label.

```json
{
  "relationships": [
    {
      "from": "major-triad",
      "to": "major-third",
      "direction": "one",
      "label": "contains",
      "explanation": "A major triad stacks a four-semitone major third above its root, giving the chord its characteristic bright quality."
    }
  ]
}
```

### 4. `taxonomy.json`
- Declare every broader category referenced in `concepts.json` or `taxonomy.json` that is not itself a concept.
- Top-level root categories use `"parents": []`.
- The combined hierarchy of concepts and categories must be a **strict DAG** (no circular ancestry).

```json
{
  "categories": [
    { "id": "chords", "parents": ["harmony"] },
    { "id": "harmony", "parents": ["music-theory"] },
    { "id": "music-theory", "parents": [] },
    { "id": "triads", "parents": ["chords"] }
  ]
}
```

### 5. `learning-path.json` (Optional, Recommended)
- Arrange concepts into prerequisite-ordered chapters (D07). Every concept in `concepts.json` should appear once.
- Include a short recall `check` at the end of each chapter and a `completionPrompt` for finishing the path.

```json
{
  "title": "Beginner path",
  "completionPrompt": "Try building a major triad from any starting note and explaining why its intervals produce that sound.",
  "chapters": [
    {
      "id": "pitch-basics",
      "title": "Hear pitch and distance",
      "goal": "Understand notes and the intervals between them before building chords.",
      "conceptIds": ["note", "major-third", "major-triad"],
      "check": {
        "question": "How many semitones separate the root and the third of a major triad?",
        "answers": ["Three semitones", "Four semitones"],
        "correctIndex": 1,
        "reason": "A major third spans four semitones; three semitones would form a minor third."
      }
    }
  ]
}
```

## Step 3: Validate Until Green

From the `my-mind-map` repository root, run:

```bash
npm run validate -- <slug>
```

Optionally verify live source URLs:

```bash
npm run validate -- <slug> --check-urls
```

Fix every error (and review any warnings such as isolated concepts or unresolved sources) until the validator exits cleanly with `0` errors.

## Step 4: Open in the App

Once validated, the mind map is immediately available locally:
- If the app is already running (`npm run dev`), click the **↻** refresh button next to the mind map switcher to load `<slug>`.
- Otherwise start the app with `npm run dev` and select it from the top-bar switcher.
