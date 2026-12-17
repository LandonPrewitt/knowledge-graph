import {
  toSlug,
  type Concept,
  type NodeMeaning,
  type DatasetBundle,
  type NoteItem,
  type Relationship,
  type Source,
  type StudyQuestion,
} from "../schema";
import { groupTree, membership } from "./spatial";
import { DEFAULT_PALETTE } from "./graphModel";

export type ConceptDraft = {
  meaning?: NodeMeaning;
  name: string;
  aliases: string[];
  groupId: string;
  newGroupMeaning?: NodeMeaning;
  newGroupName?: string;
  definition: string;
  studyQuestion?: { prompt: string; answer: string };
  sources: Source[];
  parentTags: string[];
};

export function addNodeToBundle(bundle: DatasetBundle, draft: ConceptDraft, kind: "concept" | "group") {
  if (kind === "concept") {
    const added = addConceptToBundle(bundle, draft);
    return { bundle: added.bundle, id: added.conceptId };
  }

  const parent = draft.newGroupName
    ? addGroupToBundle(bundle, draft.newGroupName, "", draft.newGroupMeaning)
    : { bundle, groupId: draft.groupId };
  const added = addGroupToBundle(parent.bundle, draft.name, parent.groupId);
  return {
    bundle: updateGroupInBundle(added.bundle, added.groupId, draft),
    id: added.groupId,
  };
}

export function addGroupToBundle(
  bundle: DatasetBundle,
  groupName: string,
  parentId = "",
  meaning: NodeMeaning = "concept",
): { bundle: DatasetBundle; groupId: string } {
  const trimmed = groupName.trim() || "New group";
  const existingIds = new Set([
    ...groupTree(bundle.subject.groups).keys(),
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
  const groups = structuredClone(bundle.subject.groups);
  if (parentId) {
    const parent = groupTree(groups).get(parentId);
    if (!parent) throw new Error("The selected parent group no longer exists.");
    (parent.group.subgroups ??= []).push({ id: groupId, meaning, name: trimmed });
  } else {
    groups.push({ id: groupId, meaning, name: trimmed, color });
  }
  return {
    groupId,
    bundle: { ...bundle, subject: { ...bundle.subject, groups } },
  };
}

function freshTag(bundle: DatasetBundle, id: string) {
  const reserved = new Set([
    ...groupTree(bundle.subject.groups).keys(),
    ...bundle.concepts.concepts.map(c => c.id),
    ...bundle.taxonomy.categories.map(c => c.id),
  ]);
  let tag = id + "-topics";
  let n = 2;
  while (reserved.has(tag)) tag = id + "-topics-" + n++;
  return tag;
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
    const added = addGroupToBundle(working, draft.newGroupName, "", draft.newGroupMeaning);
    working = added.bundle;
    targetGroupId = added.groupId;
  }

  const existingIds = new Set([...groupTree(working.subject.groups).keys(), ...working.concepts.concepts.map(c => c.id)]);
  const baseSlug = toSlug(draft.name) || "concept";
  let id = baseSlug;
  let n = 2;
  while (existingIds.has(id)) {
    id = `${baseSlug}-${n++}`;
  }

  const normalizedTags = [
    ...new Set(draft.parentTags.map(toSlug).filter((t) => t && t !== id)),
  ];
  const idFallback = id + "-topics";
  const fallbackTag =
    targetGroupId === id ? `${targetGroupId}-topics` : targetGroupId || idFallback;
  const parentTags = normalizedTags.length ? normalizedTags : [fallbackTag];

  const concept: Concept = {
    id,
    ...(draft.meaning && { meaning: draft.meaning }),
    name: draft.name.trim(),
    aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
    ...membership(working.subject.groups, targetGroupId),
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
    const added = addGroupToBundle(working, draft.newGroupName, "", draft.newGroupMeaning);
    working = added.bundle;
    targetGroupId = added.groupId;
  }

  const normalizedTags = [
    ...new Set(
      draft.parentTags.map(toSlug).filter((t) => t && t !== conceptId),
    ),
  ];
  const idFallback = freshTag(working, conceptId);
  const fallbackTag =
    targetGroupId === conceptId ? `${targetGroupId}-topics` : targetGroupId || idFallback;
  const parentTags = normalizedTags.length ? normalizedTags : [fallbackTag];

  const concepts = working.concepts.concepts.map((c) => {
    if (c.id !== conceptId) return c;
    const location = membership(working.subject.groups, targetGroupId);
    return {
      ...c,
      ...(draft.meaning && { meaning: draft.meaning }),
      name: draft.name.trim(),
      aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
      ...location,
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
      if (hint.anchorConceptId === conceptId && gId !== membership(working.subject.groups, targetGroupId).groupId) {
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
  const retainTag = bundle.taxonomy.categories.some(c => c.id === conceptId);
  const remaining = bundle.concepts.concepts.filter((c) => c.id !== conceptId);
  const extraFallbackTags: string[] = [];

  const cleanedConcepts = remaining.map((c) => {
    if (retainTag || !c.parentTags.includes(conceptId)) return c;
    const filtered = c.parentTags.filter((t) => t !== conceptId);
    if (filtered.length === 0) {
      const fallback = freshTag(bundle, c.id);
      extraFallbackTags.push(fallback);
      return { ...c, parentTags: [fallback] };
    }
    return { ...c, parentTags: filtered };
  });

  const relationships = bundle.relationships.relationships.filter(
    (r) => r.from !== conceptId && r.to !== conceptId,
  );

  let taxonomy = {
    categories: bundle.taxonomy.categories.map((cat) => ({
      ...cat,
      parents: retainTag ? cat.parents : cat.parents.filter((p) => p !== conceptId),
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
    subject: {
      ...subject,
      groups: retainTag ? subject.groups : removeGroupTag(subject.groups, conceptId),
    },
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
  meaning?: NodeMeaning;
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
    ...(draft.meaning && { meaning: draft.meaning }),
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

function removeGroupTag(groups: DatasetBundle["subject"]["groups"], id: string): DatasetBundle["subject"]["groups"] {
  return groups.map(g => ({
    ...g,
    parentTags: g.parentTags?.filter(t => t !== id),
    subgroups: g.subgroups && removeGroupTag(g.subgroups, id),
  }));
}

export function conceptToGroup(bundle: DatasetBundle, id: string): DatasetBundle {
  const next = structuredClone(bundle);
  const concepts = next.concepts.concepts;
  const index = concepts.findIndex(c => c.id === id);
  if (index < 0) return bundle;
  const [{ groupId, subgroupId, definition, ...fields }] = concepts.splice(index, 1);
  const group = { ...fields, definition: definition || undefined };
  const parent = groupTree(next.subject.groups).get(subgroupId ?? groupId);
  (parent ? (parent.group.subgroups ??= []) : next.subject.groups).push(group);
  if (next.subject.defaultConceptId === id) next.subject.defaultConceptId = concepts[0]?.id;
  const hint = next.layout?.groups?.[groupId];
  if (hint?.anchorConceptId === id) delete hint.anchorConceptId;
  // Existing taxonomy references still require a declared category.
  next.taxonomy = ensureDeclaredTags(next, [], [id]);
  return next;
}

// Lift direct children one level while keeping deeper relationships intact.
export function dissolveGroup(bundle: DatasetBundle, id: string, convert: boolean): DatasetBundle {
  const next = structuredClone(bundle);
  const groups = next.subject.groups;
  const tree = groupTree(groups);
  const entry = tree.get(id);
  if (!entry) return bundle;
  const { parent, group } = entry;
  const siblings = parent ? tree.get(parent)!.group.subgroups! : groups;
  siblings.splice(siblings.indexOf(group), 1, ...(group.subgroups ?? []));
  if (next.layout?.groups) delete next.layout.groups[id];
  for (const c of next.concepts.concepts) {
    if (c.groupId !== id && c.subgroupId !== id) continue;
    const location = c.subgroupId ?? c.groupId;
    Object.assign(c, membership(groups, location === id ? parent : location));
  }
  if (!convert) return deleteConceptFromBundle(next, id);

  const tags = group.parentTags?.length ? group.parentTags : [freshTag(next, id)];
  next.taxonomy = ensureDeclaredTags(next, [id], tags);
  let name = group.name;
  let suffix = 2;
  while (next.concepts.concepts.some(c => c.name.toLowerCase() === name.toLowerCase()))
    name = group.name + " " + suffix++;
  next.concepts.concepts.push({
    id, name, meaning: group.meaning ?? "concept", ...membership(groups, parent),
    aliases: group.aliases ?? [],
    definition: group.definition ?? "Add a definition for this node.",
    sources: group.sources?.length ? group.sources : [{ status: "unresolved", note: "Add a reference for this node." }],
    qa: group.qa ?? [], notes: group.notes ?? [], studyQuestion: group.studyQuestion,
    parentTags: tags,
  });
  const chapters = next.learningPath?.chapters;
  if (chapters?.length && !chapters.some(ch => ch.conceptIds.includes(id)))
    chapters[chapters.length - 1].conceptIds.push(id);
  return next;
}
