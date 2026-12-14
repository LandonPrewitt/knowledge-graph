import type { Relationship } from "../schema";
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
      kind: "found";
      directed: boolean;
      nodeIds: string[];
      steps: PathStep[];
    }
  | {
      kind: "disconnected";
      fromId: string;
      toId: string;
    };

function bfs(
  model: GraphModel,
  fromId: string,
  toId: string,
  directedOnly: boolean,
): PathStep[] | null {
  if (!model.conceptById.has(fromId) || !model.conceptById.has(toId)) {
    return null;
  }

  const visited = new Set<string>([fromId]);
  const prev = new Map<string, PathStep>();
  const queue: string[] = [fromId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === toId) {
      const steps: PathStep[] = [];
      let cursor = toId;
      while (cursor !== fromId) {
        const step = prev.get(cursor);
        if (!step) break;
        steps.push(step);
        cursor = step.fromId;
      }
      steps.reverse();
      return steps;
    }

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

      if (nextId && !visited.has(nextId)) {
        visited.add(nextId);
        prev.set(nextId, { fromId: current, toId: nextId, edge, reversed });
        queue.push(nextId);
      }
    }
  }

  return null;
}

/**
 * Finds the shortest chain of relationships connecting two concepts.
 * When `directedOnly` is false, prefers a strictly directed path first and
 * falls back to an undirected bridge if no forward-only chain exists.
 */
export function findShortestPath(
  model: GraphModel,
  fromId: string,
  toId: string,
  directedOnly = false,
): PathResult {
  if (!fromId || !toId) return { kind: "idle" };
  if (fromId === toId) return { kind: "same", nodeId: fromId };

  const directedSteps = bfs(model, fromId, toId, true);
  if (directedSteps) {
    const nodeIds = [fromId, ...directedSteps.map((s) => s.toId)];
    return { kind: "found", directed: true, nodeIds, steps: directedSteps };
  }

  if (!directedOnly) {
    const undirectedSteps = bfs(model, fromId, toId, false);
    if (undirectedSteps) {
      const nodeIds = [fromId, ...undirectedSteps.map((s) => s.toId)];
      return { kind: "found", directed: false, nodeIds, steps: undirectedSteps };
    }
  }

  return { kind: "disconnected", fromId, toId };
}
