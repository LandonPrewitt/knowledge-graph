import {
  toSlug,
  type Concept,
  type DatasetBundle,
  type NoteItem,
  type Relationship,
  type Source,
  type StudyQuestion,
} from "../schema";
import { DEFAULT_PALETTE } from "./graphModel";

export type ConceptDraft = {
  name: string;
  aliases: string[];
  groupId: string;
  newGroupName?: string;
  definition: string;
  studyQuestion?: { prompt: string; answer: string };
  sources: Source[];
  parentTags: string[];
};

export function addGroupToBundle(
  bundle: DatasetBundle,
  groupName: string,
): { bundle: DatasetBundle; groupId: string } {
  const trimmed = groupName.trim() || "New group";
  const existingIds = new Set([
    ...bundle.subject.groups.map((g) => g.id),
    ...bundle.concepts.concepts.map((c) => c.id),
  ]);
  const baseSlug = toSlug(trimmed) || "group";
  let groupId = existingIds.has(baseSlug) ? `${baseSlug}-group` : baseSlug;
  let n = 2;
  while (existingIds.has(groupId)) {
    groupId = `${baseSlug}-group-${n++}`;
  }
  const color =
    DEFAULT_PALETTE[bundle.subject.groups.length % DEFAULT_PALETTE.length];
  return {
    groupId,
    bundle: {
      ...bundle,
      subject: {
        ...bundle.subject,
        groups: [
          ...bundle.subject.groups,
          { id: groupId, name: trimmed, color },
        ],
      },
    },
  };
}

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
  let working = bundle;
  let targetGroupId = draft.groupId;
  if (draft.newGroupName?.trim()) {
    const added = addGroupToBundle(working, draft.newGroupName);
    working = added.bundle;
    targetGroupId = added.groupId;
  }

  const existingIds = new Set(working.concepts.concepts.map((c) => c.id));
  const baseSlug = toSlug(draft.name) || "concept";
  let id = baseSlug;
  let n = 2;
  while (existingIds.has(id)) {
    id = `${baseSlug}-${n++}`;
  }

  const normalizedTags = [
    ...new Set(draft.parentTags.map(toSlug).filter((t) => t && t !== id)),
  ];
  const fallbackTag =
    targetGroupId === id ? `${targetGroupId}-topics` : targetGroupId;
  const parentTags = normalizedTags.length ? normalizedTags : [fallbackTag];

  const concept: Concept = {
    id,
    name: draft.name.trim(),
    aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
    groupId: targetGroupId,
    definition: draft.definition.trim(),
    qa:
      draft.studyQuestion?.prompt.trim() && draft.studyQuestion?.answer.trim()
        ? [
            {
              prompt: draft.studyQuestion.prompt.trim(),
              answer: draft.studyQuestion.answer.trim(),
              createdAt: new Date().toISOString(),
            },
          ]
        : [],
    notes: [],
    sources: draft.sources,
    parentTags,
  };

  const taxonomy = ensureDeclaredTags(working, [id], parentTags);

  let learningPath = working.learningPath;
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
      ...working,
      concepts: { concepts: [...working.concepts.concepts, concept] },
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
  let working = bundle;
  let targetGroupId = draft.groupId;
  if (draft.newGroupName?.trim()) {
    const added = addGroupToBundle(working, draft.newGroupName);
    working = added.bundle;
    targetGroupId = added.groupId;
  }

  const normalizedTags = [
    ...new Set(
      draft.parentTags.map(toSlug).filter((t) => t && t !== conceptId),
    ),
  ];
  const fallbackTag =
    targetGroupId === conceptId ? `${targetGroupId}-topics` : targetGroupId;
  const parentTags = normalizedTags.length ? normalizedTags : [fallbackTag];

  const concepts = working.concepts.concepts.map((c) => {
    if (c.id !== conceptId) return c;
    const sameGroup = c.groupId === targetGroupId;
    return {
      ...c,
      name: draft.name.trim(),
      aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
      groupId: targetGroupId,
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

  const taxonomy = ensureDeclaredTags(working, [], parentTags);

  // If group changed and this concept was an anchor for its old group, clear anchor
  let layout = working.layout;
  if (layout?.groups) {
    const updatedGroups = { ...layout.groups };
    let changed = false;
    for (const [gId, hint] of Object.entries(updatedGroups)) {
      if (hint.anchorConceptId === conceptId && gId !== targetGroupId) {
        updatedGroups[gId] = { ...hint, anchorConceptId: undefined };
        changed = true;
      }
    }
    if (changed) layout = { ...layout, groups: updatedGroups };
  }

  return {
    ...working,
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

export type GroupDraft = {
  name: string;
  aliases: string[];
  definition?: string;
  studyQuestion?: { prompt: string; answer: string };
  sources: Source[];
  parentTags: string[];
};

function mapSubgroupTree(
  subgroups: DatasetBundle["subject"]["groups"][number]["subgroups"],
  targetId: string,
  updater: (sg: NonNullable<DatasetBundle["subject"]["groups"][number]["subgroups"]>[number]) => NonNullable<DatasetBundle["subject"]["groups"][number]["subgroups"]>[number],
): DatasetBundle["subject"]["groups"][number]["subgroups"] {
  if (!subgroups) return subgroups;
  return subgroups.map((sg) => {
    const next = sg.id === targetId ? updater(sg) : sg;
    return next.subgroups
      ? { ...next, subgroups: mapSubgroupTree(next.subgroups, targetId, updater) }
      : next;
  });
}

export function updateGroupInBundle(
  bundle: DatasetBundle,
  groupId: string,
  draft: GroupDraft,
): DatasetBundle {
  const normalizedTags = [
    ...new Set(draft.parentTags.map(toSlug).filter((t) => t && t !== groupId)),
  ];
  const patch = {
    name: draft.name.trim(),
    aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
    definition: draft.definition?.trim() || undefined,
    studyQuestion:
      draft.studyQuestion?.prompt.trim() && draft.studyQuestion?.answer.trim()
        ? {
            prompt: draft.studyQuestion.prompt.trim(),
            answer: draft.studyQuestion.answer.trim(),
          }
        : undefined,
    sources: draft.sources.length ? draft.sources : undefined,
    parentTags: normalizedTags.length ? normalizedTags : undefined,
  };

  const groups = bundle.subject.groups.map((g) => {
    if (g.id === groupId) {
      return { ...g, ...patch };
    }
    return g.subgroups
      ? {
          ...g,
          subgroups: mapSubgroupTree(g.subgroups, groupId, (sg) => ({
            ...sg,
            ...patch,
          })),
        }
      : g;
  });

  const taxonomy = ensureDeclaredTags(bundle, [groupId], normalizedTags);

  return {
    ...bundle,
    subject: { ...bundle.subject, groups },
    taxonomy,
  };
}

export type QaNoteAddition =
  | { kind: "qa"; prompt: string; answer: string }
  | { kind: "note"; text: string };

export function addQaOrNoteToBundle(
  bundle: DatasetBundle,
  entityId: string,
  addition: QaNoteAddition,
): DatasetBundle {
  const now = new Date().toISOString();
  const isConcept = bundle.concepts.concepts.some((c) => c.id === entityId);

  if (isConcept) {
    return {
      ...bundle,
      concepts: {
        concepts: bundle.concepts.concepts.map((c) => {
          if (c.id !== entityId) return c;
          const existingQa: StudyQuestion[] = [...(c.qa ?? [])];
          if (
            c.studyQuestion &&
            !existingQa.some((q) => q.prompt === c.studyQuestion!.prompt)
          ) {
            existingQa.unshift(c.studyQuestion);
          }
          const existingNotes: NoteItem[] = [...(c.notes ?? [])];
          if (addition.kind === "qa") {
            existingQa.push({
              prompt: addition.prompt.trim(),
              answer: addition.answer.trim(),
              createdAt: now,
            });
          } else {
            existingNotes.push({
              text: addition.text.trim(),
              createdAt: now,
            });
          }
          return {
            ...c,
            studyQuestion: undefined,
            qa: existingQa,
            notes: existingNotes,
          };
        }),
      },
    };
  }

  const updateGroupNode = <
    T extends {
      studyQuestion?: StudyQuestion;
      qa?: StudyQuestion[];
      notes?: NoteItem[];
    },
  >(
    node: T,
  ): T => {
    const existingQa: StudyQuestion[] = [...(node.qa ?? [])];
    if (
      node.studyQuestion &&
      !existingQa.some((q) => q.prompt === node.studyQuestion!.prompt)
    ) {
      existingQa.unshift(node.studyQuestion);
    }
    const existingNotes: NoteItem[] = [...(node.notes ?? [])];
    if (addition.kind === "qa") {
      existingQa.push({
        prompt: addition.prompt.trim(),
        answer: addition.answer.trim(),
        createdAt: now,
      });
    } else {
      existingNotes.push({
        text: addition.text.trim(),
        createdAt: now,
      });
    }
    return {
      ...node,
      studyQuestion: undefined,
      qa: existingQa,
      notes: existingNotes,
    };
  };

  return {
    ...bundle,
    subject: {
      ...bundle.subject,
      groups: bundle.subject.groups.map((g) => {
        if (g.id === entityId) return updateGroupNode(g);
        return g.subgroups
          ? {
              ...g,
              subgroups: mapSubgroupTree(g.subgroups, entityId, updateGroupNode),
            }
          : g;
      }),
    },
  };
}

export function removeQaOrNoteFromBundle(
  bundle: DatasetBundle,
  entityId: string,
  kind: "qa" | "note",
  index: number,
): DatasetBundle {
  const isConcept = bundle.concepts.concepts.some((c) => c.id === entityId);

  if (isConcept) {
    return {
      ...bundle,
      concepts: {
        concepts: bundle.concepts.concepts.map((c) => {
          if (c.id !== entityId) return c;
          const existingQa: StudyQuestion[] = [...(c.qa ?? [])];
          if (
            c.studyQuestion &&
            !existingQa.some((q) => q.prompt === c.studyQuestion!.prompt)
          ) {
            existingQa.unshift(c.studyQuestion);
          }
          const existingNotes: NoteItem[] = [...(c.notes ?? [])];
          if (kind === "qa") existingQa.splice(index, 1);
          else existingNotes.splice(index, 1);
          return {
            ...c,
            studyQuestion: undefined,
            qa: existingQa,
            notes: existingNotes,
          };
        }),
      },
    };
  }

  const updateGroupNode = <
    T extends {
      studyQuestion?: StudyQuestion;
      qa?: StudyQuestion[];
      notes?: NoteItem[];
    },
  >(
    node: T,
  ): T => {
    const existingQa: StudyQuestion[] = [...(node.qa ?? [])];
    if (
      node.studyQuestion &&
      !existingQa.some((q) => q.prompt === node.studyQuestion!.prompt)
    ) {
      existingQa.unshift(node.studyQuestion);
    }
    const existingNotes: NoteItem[] = [...(node.notes ?? [])];
    if (kind === "qa") existingQa.splice(index, 1);
    else existingNotes.splice(index, 1);
    return {
      ...node,
      studyQuestion: undefined,
      qa: existingQa,
      notes: existingNotes,
    };
  };

  return {
    ...bundle,
    subject: {
      ...bundle.subject,
      groups: bundle.subject.groups.map((g) => {
        if (g.id === entityId) return updateGroupNode(g);
        return g.subgroups
          ? {
              ...g,
              subgroups: mapSubgroupTree(g.subgroups, entityId, updateGroupNode),
            }
          : g;
      }),
    },
  };
}
