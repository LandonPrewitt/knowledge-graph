import {
  toSlug,
  type Concept,
  type DatasetBundle,
  type Relationship,
  type Source,
} from "../schema";

export type ConceptDraft = {
  name: string;
  aliases: string[];
  groupId: string;
  definition: string;
  studyQuestion?: { prompt: string; answer: string };
  sources: Source[];
  parentTags: string[];
};

function ensureDeclaredTags(
  bundle: DatasetBundle,
  extraConceptIds: string[],
  tagIds: string[],
): DatasetBundle["taxonomy"] {
  const knownConcepts = new Set([
    ...bundle.concepts.concepts.map((c) => c.id),
    ...extraConceptIds,
  ]);
  const existingCats = new Set(bundle.taxonomy.categories.map((c) => c.id));
  const toAdd: { id: string; parents: string[] }[] = [];

  for (const tag of tagIds) {
    if (!knownConcepts.has(tag) && !existingCats.has(tag)) {
      existingCats.add(tag);
      toAdd.push({ id: tag, parents: [] });
    }
  }

  if (toAdd.length === 0) return bundle.taxonomy;
  return {
    categories: [...bundle.taxonomy.categories, ...toAdd].sort((a, b) =>
      a.id.localeCompare(b.id),
    ),
  };
}

export function addConceptToBundle(
  bundle: DatasetBundle,
  draft: ConceptDraft,
): { bundle: DatasetBundle; conceptId: string } {
  const existingIds = new Set(bundle.concepts.concepts.map((c) => c.id));
  const baseSlug = toSlug(draft.name) || "concept";
  let id = baseSlug;
  let n = 2;
  while (existingIds.has(id)) {
    id = `${baseSlug}-${n++}`;
  }

  const normalizedTags = [
    ...new Set(draft.parentTags.map(toSlug).filter((t) => t && t !== id)),
  ];
  const parentTags = normalizedTags.length
    ? normalizedTags
    : [draft.groupId];

  const concept: Concept = {
    id,
    name: draft.name.trim(),
    aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
    groupId: draft.groupId,
    definition: draft.definition.trim(),
    ...(draft.studyQuestion?.prompt.trim() && draft.studyQuestion?.answer.trim()
      ? {
          studyQuestion: {
            prompt: draft.studyQuestion.prompt.trim(),
            answer: draft.studyQuestion.answer.trim(),
          },
        }
      : {}),
    sources: draft.sources,
    parentTags,
  };

  const taxonomy = ensureDeclaredTags(bundle, [id], parentTags);

  let learningPath = bundle.learningPath;
  if (learningPath && learningPath.chapters.length > 0) {
    const chapters = learningPath.chapters.map((ch, idx) =>
      idx === learningPath!.chapters.length - 1
        ? { ...ch, conceptIds: [...ch.conceptIds, id] }
        : ch,
    );
    learningPath = { ...learningPath, chapters };
  }

  return {
    conceptId: id,
    bundle: {
      ...bundle,
      concepts: { concepts: [...bundle.concepts.concepts, concept] },
      taxonomy,
      learningPath,
    },
  };
}

export function updateConceptInBundle(
  bundle: DatasetBundle,
  conceptId: string,
  draft: ConceptDraft,
): DatasetBundle {
  const normalizedTags = [
    ...new Set(
      draft.parentTags.map(toSlug).filter((t) => t && t !== conceptId),
    ),
  ];
  const parentTags = normalizedTags.length ? normalizedTags : [draft.groupId];

  const concepts = bundle.concepts.concepts.map((c) => {
    if (c.id !== conceptId) return c;
    const sameGroup = c.groupId === draft.groupId;
    return {
      ...c,
      name: draft.name.trim(),
      aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
      groupId: draft.groupId,
      subgroupId: sameGroup ? c.subgroupId : undefined,
      definition: draft.definition.trim(),
      studyQuestion:
        draft.studyQuestion?.prompt.trim() && draft.studyQuestion?.answer.trim()
          ? {
              prompt: draft.studyQuestion.prompt.trim(),
              answer: draft.studyQuestion.answer.trim(),
            }
          : undefined,
      sources: draft.sources,
      parentTags,
    };
  });

  const taxonomy = ensureDeclaredTags(bundle, [], parentTags);

  // If group changed and this concept was an anchor for its old group, clear anchor
  let layout = bundle.layout;
  if (layout?.groups) {
    const updatedGroups = { ...layout.groups };
    let changed = false;
    for (const [gId, hint] of Object.entries(updatedGroups)) {
      if (hint.anchorConceptId === conceptId && gId !== draft.groupId) {
        updatedGroups[gId] = { ...hint, anchorConceptId: undefined };
        changed = true;
      }
    }
    if (changed) layout = { ...layout, groups: updatedGroups };
  }

  return {
    ...bundle,
    concepts: { concepts },
    taxonomy,
    layout,
  };
}

export function deleteConceptFromBundle(
  bundle: DatasetBundle,
  conceptId: string,
): DatasetBundle {
  const remaining = bundle.concepts.concepts.filter((c) => c.id !== conceptId);
  const extraFallbackTags: string[] = [];

  const cleanedConcepts = remaining.map((c) => {
    if (!c.parentTags.includes(conceptId)) return c;
    const filtered = c.parentTags.filter((t) => t !== conceptId);
    if (filtered.length === 0) {
      extraFallbackTags.push(c.groupId);
      return { ...c, parentTags: [c.groupId] };
    }
    return { ...c, parentTags: filtered };
  });

  const relationships = bundle.relationships.relationships.filter(
    (r) => r.from !== conceptId && r.to !== conceptId,
  );

  let taxonomy = {
    categories: bundle.taxonomy.categories.map((cat) => ({
      ...cat,
      parents: cat.parents.filter((p) => p !== conceptId),
    })),
  };
  if (extraFallbackTags.length > 0) {
    taxonomy = ensureDeclaredTags(
      { ...bundle, concepts: { concepts: cleanedConcepts }, taxonomy },
      [],
      extraFallbackTags,
    );
  }

  let learningPath = bundle.learningPath;
  if (learningPath) {
    const chapters = learningPath.chapters
      .map((ch) => ({
        ...ch,
        conceptIds: ch.conceptIds.filter((id) => id !== conceptId),
      }))
      .filter((ch) => ch.conceptIds.length > 0);
    learningPath = chapters.length ? { ...learningPath, chapters } : undefined;
  }

  let layout = bundle.layout;
  if (layout) {
    const groups = layout.groups
      ? Object.fromEntries(
          Object.entries(layout.groups).map(([gId, hint]) => [
            gId,
            hint.anchorConceptId === conceptId
              ? { ...hint, anchorConceptId: undefined }
              : hint,
          ]),
        )
      : undefined;
    const positions = layout.positions ? { ...layout.positions } : undefined;
    if (positions) delete positions[conceptId];
    layout = { ...layout, groups, positions };
  }

  const subject =
    bundle.subject.defaultConceptId === conceptId
      ? { ...bundle.subject, defaultConceptId: remaining[0]?.id }
      : bundle.subject;

  return {
    ...bundle,
    subject,
    concepts: { concepts: cleanedConcepts },
    relationships: { relationships },
    taxonomy,
    learningPath,
    layout,
  };
}

export function addRelationshipToBundle(
  bundle: DatasetBundle,
  rel: Relationship,
): DatasetBundle {
  return {
    ...bundle,
    relationships: {
      relationships: [
        ...bundle.relationships.relationships,
        {
          ...rel,
          label: rel.label.trim(),
          explanation: rel.explanation.trim(),
        },
      ],
    },
  };
}

export function updateRelationshipInBundle(
  bundle: DatasetBundle,
  target: Relationship,
  next: Relationship,
): DatasetBundle {
  const idx = bundle.relationships.relationships.indexOf(target);
  if (idx < 0) return bundle;
  const copy = [...bundle.relationships.relationships];
  copy[idx] = {
    ...next,
    label: next.label.trim(),
    explanation: next.explanation.trim(),
  };
  return {
    ...bundle,
    relationships: { relationships: copy },
  };
}

export function deleteRelationshipFromBundle(
  bundle: DatasetBundle,
  target: Relationship,
): DatasetBundle {
  return {
    ...bundle,
    relationships: {
      relationships: bundle.relationships.relationships.filter((r) => r !== target),
    },
  };
}
