import {
  isQuestionAnswered,
  toSlug,
  type DatasetBundle,
  type Question,
  type Relationship,
} from "../schema";
import { groupTree } from "./spatial";

export type MatchableEntity = {
  id: string;
  name: string;
  aliases: string[];
};

export type TextMatch = {
  start: number;
  end: number;
  entityId: string;
  text: string;
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Build once for the questions pane so typing only scans the current text.
export class QuestionMatcher {
  readonly terms: { entityId: string; phrase: string; pattern: RegExp }[] = [];

  constructor(entities: Iterable<MatchableEntity>) {
    const seen = new Set<string>();
    for (const entity of entities) {
      for (const raw of [entity.name, ...entity.aliases]) {
        const phrase = raw.trim();
        if (phrase.length < 2) continue;
        const key = entity.id + "\0" + phrase.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        this.terms.push({
          entityId: entity.id,
          phrase,
          pattern: new RegExp("(?<![\\p{L}\\p{N}])" + escapeRegExp(phrase) + "(?![\\p{L}\\p{N}])", "giu"),
        });
      }
    }
    this.terms.sort((a, b) => b.phrase.length - a.phrase.length);
  }
}

/** Prefer longer non-overlapping phrases and return matches in reading order. */
export function findMatchingTextRanges(
  text: string,
  entities: Iterable<MatchableEntity> | QuestionMatcher,
  excludedIds?: ReadonlySet<string>,
): TextMatch[] {
  if (!text.trim()) return [];
  const matcher = entities instanceof QuestionMatcher ? entities : new QuestionMatcher(entities);
  const matches: TextMatch[] = [];
  for (const { entityId, pattern: re } of matcher.terms) {
    if (excludedIds?.has(entityId)) continue;
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (matches.some((existing) => start < existing.end && end > existing.start)) {
        continue;
      }
      matches.push({ start, end, entityId, text: m[0] });
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

export function detectMatchingNodeIds(
  text: string,
  entities: Iterable<MatchableEntity> | QuestionMatcher,
  excludedIds?: ReadonlySet<string>,
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const match of findMatchingTextRanges(text, entities, excludedIds)) {
    if (!seen.has(match.entityId)) {
      seen.add(match.entityId);
      ids.push(match.entityId);
    }
  }
  return ids;
}

export function allBundleEntities(bundle: DatasetBundle): MatchableEntity[] {
  const list: MatchableEntity[] = bundle.concepts.concepts.map((c) => ({
    id: c.id,
    name: c.name,
    aliases: c.aliases ?? [],
  }));
  for (const { group } of groupTree(bundle.subject.groups).values()) {
    list.push({
      id: group.id,
      name: group.name,
      aliases: group.aliases ?? [],
    });
  }
  return list;
}

export function computeAffiliatedNodeIds({
  prompt,
  answer,
  manualNodeIds = [],
  unlinkedNodeIds = [],
  entities,
  validIds,
}: {
  prompt: string;
  answer?: string;
  manualNodeIds?: string[];
  unlinkedNodeIds?: string[];
  entities: Iterable<MatchableEntity> | QuestionMatcher;
  validIds?: ReadonlySet<string>;
}): string[] {
  const unlinked = new Set(unlinkedNodeIds);
  const detected = detectMatchingNodeIds(
    answer ? `${prompt}\n${answer}` : prompt,
    entities,
    unlinked,
  );
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const id of [...manualNodeIds, ...detected]) {
    if (seen.has(id)) continue;
    if (validIds && !validIds.has(id)) continue;
    seen.add(id);
    merged.push(id);
  }
  return merged;
}

export function relationshipKey(rel: Relationship): string {
  return (
    rel.id ||
    `${rel.from}->${rel.to}:${rel.direction}:${rel.label.trim().toLowerCase()}`
  );
}

export function createRelationshipId(
  bundle: DatasetBundle,
  from: string,
  label: string,
  to: string,
): string {
  const existing = new Set(
    bundle.relationships.relationships.map((r) => r.id).filter(Boolean),
  );
  const base = toSlug(`${from}-${label}-${to}`) || "rel";
  let id = base;
  let n = 2;
  while (existing.has(id)) id = `${base}-${n++}`;
  return id;
}

export function isUnresolvedNode(entity: {
  kind: "concept" | "group";
  definition?: string;
}): boolean {
  return entity.kind === "concept" && !entity.definition?.trim();
}

function nextQuestionId(bundle: DatasetBundle, prompt: string): string {
  const existing = new Set((bundle.questions?.questions ?? []).map((q) => q.id));
  const base = toSlug(prompt).slice(0, 48).replace(/-+$/, "") || "question";
  let id = base;
  let n = 2;
  while (existing.has(id)) id = `${base}-${n++}`;
  return id;
}

export type AddQuestionInput = {
  prompt: string;
  answer?: string;
  nodeIds?: string[];
  unlinkedNodeIds?: string[];
  relationshipIds?: string[];
  createdAt?: string;
};

export function addQuestionToBundle(
  bundle: DatasetBundle,
  input: AddQuestionInput,
): { bundle: DatasetBundle; questionId: string } {
  const prompt = input.prompt.trim();
  const answer = input.answer?.trim() || undefined;
  const now = input.createdAt ?? new Date().toISOString();
  const entities = allBundleEntities(bundle);
  const validIds = new Set(entities.map((e) => e.id));
  const unlinkedNodeIds = [...new Set(input.unlinkedNodeIds ?? [])].filter((id) =>
    validIds.has(id),
  );
  const nodeIds = computeAffiliatedNodeIds({
    prompt,
    answer,
    manualNodeIds: input.nodeIds ?? [],
    unlinkedNodeIds,
    entities,
    validIds,
  });

  const questionId = nextQuestionId(bundle, prompt);
  const question: Question = {
    id: questionId,
    prompt,
    ...(answer ? { answer, answeredAt: now } : {}),
    createdAt: now,
    nodeIds,
    unlinkedNodeIds,
    relationshipIds: [...new Set(input.relationshipIds ?? [])],
  };

  const existing = bundle.questions?.questions ?? [];
  return {
    questionId,
    bundle: {
      ...bundle,
      questions: { questions: [...existing, question] },
    },
  };
}

export type UpdateQuestionPatch = {
  prompt?: string;
  answer?: string;
  nodeIds?: string[];
  unlinkedNodeIds?: string[];
  relationshipIds?: string[];
};

export function updateQuestionInBundle(
  bundle: DatasetBundle,
  questionId: string,
  patch: UpdateQuestionPatch,
): DatasetBundle {
  const existing = bundle.questions?.questions ?? [];
  if (!existing.some((q) => q.id === questionId)) return bundle;

  const entities = allBundleEntities(bundle);
  const validIds = new Set(entities.map((e) => e.id));
  const now = new Date().toISOString();

  const questions = existing.map((q) => {
    if (q.id !== questionId) return q;
    const nextPrompt =
      patch.prompt !== undefined ? patch.prompt.trim() : q.prompt;
    const nextAnswerRaw =
      patch.answer !== undefined ? patch.answer.trim() : q.answer?.trim() ?? "";
    const nextAnswer = nextAnswerRaw || undefined;
    const wasAnswered = isQuestionAnswered(q);
    const nowAnswered = Boolean(nextAnswer);
    const nextAnsweredAt = nowAnswered
      ? wasAnswered
        ? q.answeredAt ?? now
        : now
      : undefined;

    const unlinkedNodeIds = [
      ...new Set(patch.unlinkedNodeIds ?? q.unlinkedNodeIds ?? []),
    ].filter((id) => validIds.has(id));
    const manualNodeIds = (patch.nodeIds ?? q.nodeIds ?? []).filter(
      (id) => !unlinkedNodeIds.includes(id),
    );
    const nodeIds = computeAffiliatedNodeIds({
      prompt: nextPrompt,
      answer: nextAnswer,
      manualNodeIds,
      unlinkedNodeIds,
      entities,
      validIds,
    });
    const relationshipIds = [
      ...new Set(patch.relationshipIds ?? q.relationshipIds ?? []),
    ];

    return {
      ...q,
      prompt: nextPrompt,
      answer: nextAnswer,
      answeredAt: nextAnsweredAt,
      nodeIds,
      unlinkedNodeIds,
      relationshipIds,
    };
  });

  return { ...bundle, questions: { questions } };
}

export function deleteQuestionFromBundle(
  bundle: DatasetBundle,
  questionId: string,
): DatasetBundle {
  const existing = bundle.questions?.questions ?? [];
  const next = existing.filter((q) => q.id !== questionId);
  return {
    ...bundle,
    questions: next.length ? { questions: next } : undefined,
  };
}

export function attachNodeToQuestionInBundle(
  bundle: DatasetBundle,
  questionId: string,
  nodeId: string,
): DatasetBundle {
  const q = bundle.questions?.questions.find((item) => item.id === questionId);
  if (!q) return bundle;
  return updateQuestionInBundle(bundle, questionId, {
    nodeIds: [...new Set([...q.nodeIds, nodeId])],
    unlinkedNodeIds: (q.unlinkedNodeIds ?? []).filter((id) => id !== nodeId),
  });
}

export function unlinkNodeFromQuestionInBundle(
  bundle: DatasetBundle,
  questionId: string,
  nodeId: string,
): DatasetBundle {
  const q = bundle.questions?.questions.find((item) => item.id === questionId);
  if (!q) return bundle;
  return updateQuestionInBundle(bundle, questionId, {
    nodeIds: q.nodeIds.filter((id) => id !== nodeId),
    unlinkedNodeIds: [...new Set([...(q.unlinkedNodeIds ?? []), nodeId])],
  });
}

export function attachRelationshipToQuestionInBundle(
  bundle: DatasetBundle,
  questionId: string,
  rel: Relationship,
): DatasetBundle {
  const q = bundle.questions?.questions.find((item) => item.id === questionId);
  if (!q) return bundle;
  const key = relationshipKey(rel);
  return updateQuestionInBundle(bundle, questionId, {
    nodeIds: [...new Set([...q.nodeIds, rel.from, rel.to])],
    unlinkedNodeIds: (q.unlinkedNodeIds ?? []).filter(
      (id) => id !== rel.from && id !== rel.to,
    ),
    relationshipIds: [...new Set([...(q.relationshipIds ?? []), key])],
  });
}

export function updateConceptDefinitionInBundle(
  bundle: DatasetBundle,
  conceptId: string,
  definition: string,
): DatasetBundle {
  return {
    ...bundle,
    concepts: {
      concepts: bundle.concepts.concepts.map((c) =>
        c.id === conceptId ? { ...c, definition: definition.trim() } : c,
      ),
    },
  };
}

export function sortQuestionsByCreatedAt(
  questions: readonly Question[],
  order: "oldest" | "newest" = "oldest",
): Question[] {
  return [...questions].sort((a, b) => {
    const ta = Date.parse(a.createdAt) || 0;
    const tb = Date.parse(b.createdAt) || 0;
    const diff = order === "oldest" ? ta - tb : tb - ta;
    return diff || a.id.localeCompare(b.id);
  });
}

export function groupQuestions(
  questions: readonly Question[],
  order: "oldest" | "newest" = "oldest",
): { unanswered: Question[]; answered: Question[] } {
  const unanswered: Question[] = [];
  const answered: Question[] = [];
  for (const q of questions) {
    if (isQuestionAnswered(q)) answered.push(q);
    else unanswered.push(q);
  }
  return {
    unanswered: sortQuestionsByCreatedAt(unanswered, order),
    answered: sortQuestionsByCreatedAt(answered, order),
  };
}
