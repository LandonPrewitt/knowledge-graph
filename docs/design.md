# Mind Maps for learning

Living design document · Version 0.19 · 19 December 2026 · Architecture phase

A learner should be able to name a subject and get an interactive map they can explore from first principles. The long-term goal is mastery. A useful test is whether the learner can explain a concept independently, place it in a broader category, describe how it connects to another concept and apply it to an unfamiliar example.

The current prototype covers machine learning and large language models. The future skill should work across subjects. The decisions below capture the learning experience to preserve when the subject changes.

## 1. Decisions we have made

These decisions reflect the learner’s requests. The numbers in parentheses identify the original Canvas messages so later revisions can be traced. The latest direction governs whenever feedback refined an earlier idea.

### D01 · Start from zero (1, 3, 10)

Assume no prior knowledge. Explain the purpose of a concept, what it is, why it matters and how it works. Define unfamiliar terms at the point of use or make a simpler explanation immediately reachable. Give the learner a useful mental model before introducing notation.

The first prototype assumed familiarity with model engineering. Its controls made it possible to change values without understanding the underlying idea. Interaction should help a learner reason about something they can already name.

### D02 · Give the subject a spatial structure (5, 6)

Use an infinite canvas with meaningful groups and directional connections. Let people move freely between an overview, a group and an individual concept. Make the current selection easy to locate. Keep names short enough to scan, with longer explanations available on demand.

Groups should answer “Which part of this subject am I exploring?” Choose them for the subject. A group is a way to organize space. A concept may belong to several broader categories even if it appears in just one place.

### D03 · Make every concept understandable by itself (8, 12)

Selecting a term should reveal a precise, beginner-readable definition. Explain the type of thing it is and the property that distinguishes it. Expand an acronym on first use. Support the definition with a concrete mechanism, distinction or example when that improves understanding.

The running “In context” story was removed. At the clustering step, sorting mail into folders described a use without explaining how a group forms. A better explanation describes how one method assigns points to nearby centers and updates those centers. Make clear that this is one method among several.

### D04 · Give every term an authoritative resource (8)

Link each concept to a relevant official online resource that lets the learner go deeper. Prefer a direct glossary entry, a standards body, the responsible institution’s documentation or the original authors’ paper. Identify the publisher or source type. Verify that the destination covers the specific concept.

Some fields lack a single official authority. The policy for these cases is still open. Flag an unresolved source instead of presenting an unofficial page as official.

### D05 · Teach the relationship, including its direction (5, 8, 23)

Choose the direction that expresses the actual relationship. Use a plain line for an association without direction, a single arrow for a one-way statement and arrows at both ends for reciprocal influence. A one-way arrow should read as a sentence from source through verb to target. Explain both directions of a feedback loop. A symmetric association alone does not imply reciprocal influence. Direction expresses the stated relationship. It does not automatically imply chronology, causality, ancestry or lesson order.

Keep the mind map label brief. Selecting a relationship or expanding it in the side panel must reveal the reason for that specific connection, how it works or why it matters. Restating the label adds little. Allow the learner to follow the connection to its other endpoint.

Example — Tokenization → produces → Tokens. A tokenizer applies splitting rules to text. The word “playing” might become one unit or two pieces, depending on those rules. That explains both the output and why it can differ between systems.

### D06 · Use tags only for broader categories (14, 16, 18, 25, 27, 31, 41; D15)

Show one or more clickable hashtags as a single wrapping group below the definition. Use as many as the concept warrants. Include immediate parents, higher ancestors or both. Favor the most informative parent first. A tag should complete “This is a kind of …” or “This belongs within the broader field of …”.

Exclude the term itself, narrower concepts, components, peers, applications, outcomes and merely associated words. Put those relationships in the mind map where the verb makes their meaning clear. The original four labeled slots for what, where, why and how were retired. Those questions can guide the explanation without defining the tags.

Selecting a tag clears the single-term highlight and all incident link emphasis. Highlight every matching concept equally and show the matching set in the side panel. Selecting a result returns to individual selection. Use a Back control in both directions. It is an icon-only button showing a back arrow; its accessible name and custom tooltip name the destination, for example “Back to #caches”. (This replaces the earlier named Back button that spelled the destination out as visible text; D15 favors icons over button labels.) From a term opened from tag results, restore the tag, its highlighted set and list position. Back again restores the originating term and map view. Keep this history separate from progress through the course.

Example — A KV cache belongs to #attention-caches, #caches and #data-structures. Keys and values are things it stores. Faster inference is a possible result. Neither is a parent category.

### D07 · Offer a guided route without restricting exploration (10, 12)

Offer an optional path through the entire mind map for a complete beginner. Order concepts by what the learner needs to understand first. Introduce a foundation before building on it, group related steps and avoid unnecessary repetition. Make it easy to explore a branch and return to the same place.

Each step teaches the selected concept independently. The path provides sequencing, while the concept supplies the explanation. Reuse the same definition in guided and free exploration. Distinguish visiting every step from demonstrating mastery. The best order for a particular learner remains an empirical question.

### D08 · Application-first tool with a companion dataset-init skill (20, 21)

Build a standalone, local-first multi-subject application rather than a skill that generates one-off apps. Keep the subject’s content separate from the reusable interface and learning design so any valid dataset can be opened in the same workspace. A companion skill exists specifically to help an AI agent research a topic and initialize a new dataset in the user’s local library (`~/.knowledge-graph/graphs/<slug>/`, overridable via `KG_DATA_DIR`).

Store user-created datasets and learner state locally outside the git repository. The repository persists only a single built-in demo dataset (`demo/ml-llm/`). (Refines the earlier direction that treated the skill itself as the primary product; the reusable interface and learning rules now live in the app while the skill focuses on dataset scaffolding and validation.)

### D09 · Select first, focus second (23, 25, 49, 51; D15)

On the full map, the first click on a term moves selection to it and updates the side panel in place. Preserve zoom, pan and surrounding concepts. A second click on the same term opens its immediate connections. Selecting another term starts the sequence again. Hovering is a preview and does not count as the first click. Clicking blank canvas space outside groups clears the selection and restores normal node visibility; clicking inside a group or nested subgroup opens the deepest group layer under the cursor. Panning never deselects. Group titles remain interactive.

Keep the selection and its direct neighbors at full contrast. Dim other nodes without moving them or preventing selection. A hovered or keyboard-focused term remains readable. Category views use their own matching set.

Use the highlighted concept’s color for all of its active links, including arrowheads. Keep direction legible at overview and detail scales, with small, distinct arrowheads and a visual key. The key shows each direction mode as its own drawn glyph (a plain line, a single arrow, arrows at both ends) in the link color, with the words only in its accessible name and tooltip. (This replaces the earlier text key; D15 favors visual cues over written instructions.) Keep the connecting strokes thin and quiet. Heavy lines competed with the concepts in the overview. The goal is to trace a relationship without losing the surrounding map.

### D10 · Resize the mind map and details together (29)

Let the learner resize the details panel. As the boundary moves, reflow the text and tags, adjust the mind map to its available space and keep the current subject in view. A reader should be able to give a definition more room or expand the map without losing their place.

### D11 · Remember the reading layout (33, 35)

Always show the term heading, its tags and the full definition without collapse controls. Keep navigation visible. Start all other sections collapsed. Let the learner open or close the question, sources, visuals, chapter checks and relationships independently. Apply each choice to every subsequently selected term until the learner changes it, even if an intervening term lacks that section.

When the learner explicitly follows a relationship label, reveal the relevant explanation. Individual relationship explanations belong to that connection. The surrounding section preference belongs to the learner.

### D12 · Folio reading panel (37, 39, 41, 43; D15)

Adopt option B from the second comparison, Folio. Share a compact top row between the icon-only Back control and the group name. Follow it with an italic heading, a 15px Georgia definition with a drop cap, compact rounded tags and numbered expandable sections. Use the term group color from the map for panel accents and subtle tinting. Keep the color readable on both light and dark backgrounds.

### D13 · Personal classification and nested groups (45)

Allow learners to add and remove tags on an individual term. Preserve the broader-category meaning from D06. A category can itself have a definition as a mind map term. Let the learner move between its category view and its term view without confusing the two.

Support subgroups within groups and narrower tags within broader tags. A category may have several legitimate parents. Show meaningful levels where they clarify the subject and avoid forcing artificial subdivisions. Preserve the distinction between spatial grouping, category membership and ordinary mind map edges.

### D14 · Hide unrelated connections independently (47)

Provide a reversible switch on the overview that keeps all terms in position but shows only edges incident to the selection. Follow the selected term as it changes. Preserve framing and distinguish this from the focused view that removes unrelated terms too. While viewing a category with no individual selection, the switch hides all lines.

### D15 · Custom, icon-first, quiet and fluid interface (UX rules, 16 December 2026)

Apply the learner’s personal interface rules everywhere in the app. Where an earlier decision conflicts with them, these rules win and that decision is revised to agree (D06, D09 and D12 were updated).

Replace built-in browser and operating-system controls with custom ones that match the app: tooltips instead of `title` text, dropdowns instead of native selects, suggestion lists instead of datalists, dialogs instead of `window.confirm`, animated sections instead of native disclosure triangles, and themed scrollbars. Custom controls must stay keyboard accessible and readable in light and dark themes.

Make buttons icon-only by default, using animated icons from Lucide Animated, or UseAnimations when Lucide Animated has no fitting icon. Choose icons whose meaning is obvious. Every icon-only button still carries an accessible name and a custom tooltip. Keep visible words only where they are genuinely needed for clarity, such as confirming a destructive action or submitting a form.

Prefer layouts, hierarchy and visual cues that explain themselves over helper text and written instructions. Remove copy that an icon, affordance or arrangement already communicates.

Never let the interface change abruptly. Animate elements smoothly when they move, expand, collapse, appear or disappear, and respect the system’s reduced-motion setting. Style with Tailwind CSS using the shared theme tokens, so spacing, color and motion stay consistent across the app.

### D16 · Visuals belong to nodes (19 December 2026)

An interactive visual is a piece of a node, like its definition, links or attachments. Any node or group in any map can have one or more. Show each as its own section directly below the tags, with a button that opens it large. Both views share the same state, so opening the large one keeps what the learner has set. Add and remove visuals in the node editor.

This replaces the row of lesson tabs above the map, which kept the visuals apart from the concepts they explain. A visual stands alone: it doesn’t know which map it is in, so it has no next or previous lesson. The guided path (D07) provides the order.

Visuals keep the app’s own accent instead of the panel’s group color (D12), so the series in a figure stay distinct in every group. Text must never rely on a color’s name to identify a series.

### D17 · Three views of a node’s connections (19 December 2026)

Let the learner read the connections in the side panel as a list, a paragraph or a diagram, chosen with three icon buttons in the section header. Like the open sections (D11), the choice applies to every node and group until it is changed. Start with the list.

A label always reads from source to target, so every view keeps that order. In the list, outgoing rows read “→ uses Attention” and incoming rows read “Embeddings feed a →”, without repeating the current node. The diagram puts incoming nodes above the current one and outgoing nodes below it, with the label before an outgoing node and after an incoming one. A connection that goes both ways has an arrow at each end, and one without a direction has none.

The paragraph is composed from the labels exactly as typed. Connections that go both ways or have no direction are often named with a noun, such as “service trade-off”. Placed among the one-way connections they would read as a claim about direction, so each gets its own sentence with the label in brackets.

Clicking a connection opens its explanation in place in every view, and what is open stays open when the view changes. This replaces the single list that spelled out both node names in every row.

## 2. Prototype choices we can change

The ML and LLM demo has 89 concepts and 18 real-world examples across 10 groups and 28 subgroups, with 155 relationships and a 15-chapter path. The connection filter shows all connections, only concept pairs, or only thing pairs. Mixed pairs appear only in the full view.

The interface uses a searchable, zoomable canvas, a focused view of incoming and outgoing connections, a side panel, group shortcuts, tag filtering and a way to return to the full map. Each term has a short question and answer. Color helps identify groups, while text labels convey the same information.

The path currently visits each term once. Learners can jump between steps, return from a detour, answer a chapter question and resume from browser-local progress. Completion records navigation. The seven interactive experiments and the small prediction exercise are visuals on eight of the demo’s nodes (D16).

The tag implementation stores direct parents and derives their ancestors. Personal additions and exclusions are local to one term in this browser. New tags can have an optional parent. Restore defaults removes personal overrides for that term. Group navigation drills into the existing map, keeping node positions stable. The subject-specific definitions, educational questions, relationships and teaching order are maintained separately from the canvas renderer. The prototype runs in Vibe Canvas in Chrome with light and dark themes. The eventual delivery environment is undecided.

The comparison tool retains the other layouts for experimentation. Folio is the default.

## 3. Dataset schema and companion initialization skill

This section defines the canonical dataset model shared by the application, the structural validator CLI and the companion dataset-initialization skill.

### Inputs and scope

Start with the requested topic and any explicit constraints. Identify its boundaries, the intended learner and what understanding would look like. For a broad field, state the scope of the first map and identify major omissions. A topic alone should be enough to begin when reasonable defaults exist.

### Content model

Subject — A title, scope, learning goals and meaningful groups. Give each concept a stable identifier so renaming it preserves connections and progress.

Concept — One canonical entry for the displayed term, aliases, group, definition, explanatory detail, source, direct parent categories and any interactive visuals, listed by id. Guided steps refer to that entry by identifier.

Relationship — Two concept identifiers, a direction mode, a brief label and a relationship-specific explanation. Keep the general connections separate from the parent hierarchy. Feedback loops can be valid in a subject mind map. A category cannot be its own ancestor.

Learning path — A sequence of concept references arranged around prerequisites, chapter goals and optional checks. If a pair of ideas depends on each other, give the simpler introductory explanation first and return to the deeper connection later.

### Generation and review

Scope the topic, identify the foundational terms, check sources and write the definitions. Organize the concepts into groups. Classify them and add meaningful directed relationships. Design the path after checking what each explanation assumes. Run structural checks and review the result as a first-time learner.

Reuse the rendering and navigation code across topics. Automate checks for missing definitions, invalid source destinations, unknown endpoints, duplicate entries, empty explanations, circular ancestry and missing path coverage. Human or model review is still needed for misleading classifications, weak explanations and incorrect prerequisites.

### Cross-subject test case

For a music theory map, “Major triad” could carry #triads and #chords. The notes that form it belong in an explanation of its structure. A relationship could read “Major triad → contains → Major third” and explain the four-semitone interval from the root. A beginner would encounter notes and intervals before chord construction. This is a design test, not a second implemented mind map.

## 4. Questions still open

How should the skill choose a useful boundary for a broad request such as “history”? When should it create smaller linked maps?

What qualifies as sufficiently authoritative for fields without an official reference? How should differing schools of thought be represented?

What should count as evidence that someone has mastered a topic? Options to evaluate include explaining an unseen connection, correcting a misconception and solving a new problem.

Which interactions should always ship with the skill? Which should vary by subject, device or user preference? How should progress survive a change in mind map content or browser?

## 5. How to maintain this record

When a design request arrives, identify whether it changes a general decision, a prototype choice or an unresolved question. Update the relevant section in the same iteration. Preserve the decision identifier when revising an existing rule. Add the originating message number and retain a short explanation of any superseded direction that would otherwise be easy to reintroduce.

Give genuinely new decisions the next available D number. Keep implementation experiments separate until the learner adopts them. Update the version and date when the design changes. When the skill is created, move settled rules into their canonical skill instructions or supporting references and keep this record focused on rationale and open decisions.

















