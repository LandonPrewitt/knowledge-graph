import type { Relationship, Subgroup } from "../schema";
import type { GraphModel } from "./graphModel";

export type PathStep = {
  /** Node we travel from along this step of the chain */
  fromId: string;
  /** Node we travel to along this step of the chain */
  toId: string;
  /** Underlying relationship from the dataset */
  edge: Relationship;
  /** True if we traversed a one-way edge opposite to its arrow direction */
  reversed: boolean;
};

export type PathResult =
  | { kind: "idle" }
  | { kind: "same"; nodeId: string }
  | {
      kind: "contained";
      fromId: string;
      toId: string;
      /** "ancestor" if fromId contains toId, "descendant" if toId contains fromId */
      relation: "ancestor" | "descendant";
      /** Ordered chain of IDs from `fromId` to `toId` through the group hierarchy */
      hierarchyIds: string[];
    }
  | {
      kind: "found";
      directed: boolean;
      /** User-selected starting entity (concept or group at any depth) */
      fromId: string;
      /** User-selected destination entity (concept or group at any depth) */
      toId: string;
      /** Actual node where the relationship chain begins (fromId or a member inside fromId) */
      startId: string;
      /** Actual node where the relationship chain ends (toId or a member inside toId) */
      endId: string;
      /** Nodes along the relationship chain [startId, ..., endId] */
      nodeIds: string[];
      steps: PathStep[];
    }
  | {
      kind: "disconnected";
      fromId: string;
      toId: string;
    };

function findGroupPathInSubgroups(
  subgroups: Subgroup[] | undefined,
  targetId: string,
  prefix: string[],
): string[] | null {
  if (!subgroups) return null;
  for (const sg of subgroups) {
    const next = [...prefix, sg.id];
    if (sg.id === targetId) return next;
    const nested = findGroupPathInSubgroups(sg.subgroups, targetId, next);
    if (nested) return nested;
  }
  return null;
}

/**
 * Returns the full hierarchy path [topGroupId, ..., entityId] for any concept or
 * group/subgroup at arbitrary nesting depth.
 */
function getHierarchyPath(model: GraphModel, entityId: string): string[] {
  const concept = model.conceptById.get(entityId);
  if (concept) {
    return [...concept.groupPathIds, concept.id];
  }
  for (const g of model.subject.groups) {
    if (g.id === entityId) return [g.id];
    const nested = findGroupPathInSubgroups(g.subgroups, entityId, [g.id]);
    if (nested) return nested;
  }
  return [entityId];
}

function findSubgroupNode(
  subgroups: Subgroup[] | undefined,
  targetId: string,
): Subgroup | null {
  if (!subgroups) return null;
  for (const sg of subgroups) {
    if (sg.id === targetId) return sg;
    const nested = findSubgroupNode(sg.subgroups, targetId);
    if (nested) return nested;
  }
  return null;
}

function collectDescendantGroupIds(
  subgroups: Subgroup[] | undefined,
  out: string[],
): void {
  if (!subgroups) return;
  for (const sg of subgroups) {
    out.push(sg.id);
    collectDescendantGroupIds(sg.subgroups, out);
  }
}

/**
 * Returns all node IDs belonging to an entity:
 * - For a concept: `[entityId]`
 * - For a group at any depth: `[entityId, ...descendantSubgroups, ...memberConcepts]`
 *   ordered so the group itself comes first, then shallower subgroups, then concepts.
 */
function getMemberIds(model: GraphModel, entityId: string): string[] {
  const entity = model.entityById.get(entityId);
  if (!entity) return [];
  if (entity.kind === "concept") return [entityId];

  const members: string[] = [entityId];

  // Collect all descendant subgroup IDs recursively (arbitrary depth)
  for (const g of model.subject.groups) {
    if (g.id === entityId) {
      collectDescendantGroupIds(g.subgroups, members);
      break;
    }
    const sg = findSubgroupNode(g.subgroups, entityId);
    if (sg) {
      collectDescendantGroupIds(sg.subgroups, members);
      break;
    }
  }

  // Collect all concepts belonging to this group or any of its descendants
  for (const c of model.concepts) {
    if (c.groupPathIds.includes(entityId)) {
      members.push(c.id);
    }
  }

  return members;
}

type BfsMatch = {
  startId: string;
  endId: string;
  steps: PathStep[];
};

function multiBfs(
  model: GraphModel,
  fromId: string,
  toId: string,
  sources: string[],
  targets: string[],
  directedOnly: boolean,
): BfsMatch | null {
  if (sources.length === 0 || targets.length === 0) return null;

  const sourceSet = new Set(sources);
  const targetSet = new Set(targets);
  const dist = new Map<string, number>();
  const origin = new Map<string, string>();
  const prev = new Map<string, PathStep>();
  const queue: string[] = [];

  for (const s of sources) {
    if (!model.entityById.has(s) || dist.has(s)) continue;
    dist.set(s, 0);
    origin.set(s, s);
    queue.push(s);
  }

  let bestDist = Infinity;
  const reachedTargets: string[] = [];

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++]!;
    const d = dist.get(current)!;

    if (d > bestDist) break;

    if (d > 0 && targetSet.has(current)) {
      bestDist = d;
      reachedTargets.push(current);
      continue;
    }

    if (d >= bestDist) continue;

    for (const edge of model.related(current)) {
      let nextId: string | null = null;
      let reversed = false;

      if (edge.from === current) {
        nextId = edge.to;
      } else if (edge.to === current) {
        if (edge.direction === "both" || edge.direction === "none") {
          nextId = edge.from;
        } else if (!directedOnly) {
          nextId = edge.from;
          reversed = true;
        }
      }

      if (!nextId || !model.entityById.has(nextId)) continue;
      if (sourceSet.has(nextId) || dist.has(nextId)) continue;

      dist.set(nextId, d + 1);
      origin.set(nextId, origin.get(current)!);
      prev.set(nextId, { fromId: current, toId: nextId, edge, reversed });
      queue.push(nextId);
    }
  }

  if (reachedTargets.length === 0) return null;

  // Prefer direct matches on fromId / toId when multiple shortest bridges tie in length
  reachedTargets.sort((a, b) => {
    const aScore =
      (a === toId ? 2 : 0) + (origin.get(a) === fromId ? 2 : 0);
    const bScore =
      (b === toId ? 2 : 0) + (origin.get(b) === fromId ? 2 : 0);
    return bScore - aScore;
  });

  const endId = reachedTargets[0]!;
  const startId = origin.get(endId)!;
  const steps: PathStep[] = [];
  let cursor = endId;
  while (cursor !== startId) {
    const step = prev.get(cursor);
    if (!step) break;
    steps.push(step);
    cursor = step.fromId;
  }
  steps.reverse();

  return { startId, endId, steps };
}

/**
 * Finds the shortest chain of relationships connecting any two entities
 * (concept ↔ concept, group ↔ group at any nesting level, or group ↔ concept).
 *
 * - If one entity is hierarchically inside the other, returns `kind: "contained"`.
 * - Otherwise runs multi-source, multi-target BFS across each endpoint and its
 *   member subgroups/concepts, preferring strictly directed paths first when
 *   `directedOnly` is false.
 */
export function findShortestPath(
  model: GraphModel,
  fromId: string,
  toId: string,
  directedOnly = false,
): PathResult {
  if (!fromId || !toId) return { kind: "idle" };
  if (fromId === toId) return { kind: "same", nodeId: fromId };
  if (!model.entityById.has(fromId) || !model.entityById.has(toId)) {
    return { kind: "disconnected", fromId, toId };
  }

  // Check hierarchical containment (group -> subgroup/concept or vice versa)
  const fromPath = getHierarchyPath(model, fromId);
  const toPath = getHierarchyPath(model, toId);

  const fromInTo = toPath.indexOf(fromId);
  if (fromInTo !== -1) {
    return {
      kind: "contained",
      fromId,
      toId,
      relation: "ancestor",
      hierarchyIds: toPath.slice(fromInTo),
    };
  }

  const toInFrom = fromPath.indexOf(toId);
  if (toInFrom !== -1) {
    return {
      kind: "contained",
      fromId,
      toId,
      relation: "descendant",
      hierarchyIds: fromPath.slice(toInFrom).reverse(),
    };
  }

  const sources = getMemberIds(model, fromId);
  const targets = getMemberIds(model, toId);

  const directedMatch = multiBfs(model, fromId, toId, sources, targets, true);
  if (directedMatch) {
    const nodeIds = [
      directedMatch.startId,
      ...directedMatch.steps.map((s) => s.toId),
    ];
    return {
      kind: "found",
      directed: true,
      fromId,
      toId,
      startId: directedMatch.startId,
      endId: directedMatch.endId,
      nodeIds,
      steps: directedMatch.steps,
    };
  }

  if (!directedOnly) {
    const undirectedMatch = multiBfs(
      model,
      fromId,
      toId,
      sources,
      targets,
      false,
    );
    if (undirectedMatch) {
      const nodeIds = [
        undirectedMatch.startId,
        ...undirectedMatch.steps.map((s) => s.toId),
      ];
      return {
        kind: "found",
        directed: false,
        fromId,
        toId,
        startId: undirectedMatch.startId,
        endId: undirectedMatch.endId,
        nodeIds,
        steps: undirectedMatch.steps,
      };
    }
  }

  return { kind: "disconnected", fromId, toId };
}
