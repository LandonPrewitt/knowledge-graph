import type { DatasetBundle, Group } from "../schema";
import { groupTree } from "./spatial";

type Branch = { id: string; subgroups?: Branch[] };
type Board = {
  layout: DatasetBundle["layout"];
  groups: Branch[];
  membership: Map<string, { groupId: string; subgroupId?: string }>;
};

export type Moves = { undo: Board[]; redo: Board[] };
export type Direction = keyof Moves;
export const noMoves: Moves = { undo: [], redo: [] };

// Keep only spatial data. Text, notes, relationships and other edits always
// come from the current bundle, including edits made while changing groups.
function snapshot(bundle: DatasetBundle): Board {
  function tree(groups: Group[]): Branch[] {
    return groups.map(({ id, subgroups }) => ({ id, subgroups: subgroups && tree(subgroups) }));
  }
  return {
    layout: bundle.layout,
    groups: tree(bundle.subject.groups),
    membership: new Map(bundle.concepts.concepts.map(({ id, groupId, subgroupId }) =>
      [id, { groupId, subgroupId }])),
  };
}

export function recordMove(moves: Moves, before: DatasetBundle): Moves {
  return { undo: [...moves.undo.slice(-99), snapshot(before)], redo: [] };
}

export function restoreMove(moves: Moves, direction: Direction, current: DatasetBundle) {
  const board = moves[direction].at(-1);
  if (!board) return;
  const byId = groupTree(current.subject.groups);
  function restore(branches: Branch[]): Group[] {
    return branches.map(({ id, subgroups }) => ({
      ...byId.get(id)!.group,
      subgroups: subgroups && restore(subgroups),
    }));
  }
  const bundle: DatasetBundle = {
    ...current,
    layout: board.layout,
    subject: { ...current.subject, groups: restore(board.groups) },
    concepts: {
      ...current.concepts,
      concepts: current.concepts.concepts.map(c => ({ ...c, ...board.membership.get(c.id) })),
    },
  };
  const opposite = direction === "undo" ? "redo" : "undo";
  return {
    bundle,
    moves: {
      ...moves,
      [direction]: moves[direction].slice(0, -1),
      [opposite]: [...moves[opposite], snapshot(current)],
    },
  };
}
