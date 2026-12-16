import type { Concept, DatasetBundle, Group, Point } from "../schema";
import type { GraphModel, GroupContainer } from "./graphModel";

export function groupTree(groups: Group[]) {
  const index = new Map<string, { group: Group; parent: string; root: string }>();
  function visit(list: Group[], parent = "", root = "") {
    for (const group of list) {
      index.set(group.id, { group, parent, root: root || group.id });
      visit(group.subgroups ?? [], group.id, root || group.id);
    }
  }
  visit(groups);
  return index;
}

export function membership(groups: Group[], parent: string) {
  const groupId = groupTree(groups).get(parent)?.root ?? "";
  return { groupId, subgroupId: parent && parent !== groupId ? parent : undefined };
}

export function members(model: GraphModel, id: string) {
  const result = new Set([id]);
  for (const [key, entry] of groupTree(model.subject.groups)) {
    if (result.has(entry.parent)) result.add(key);
  }
  for (const c of model.concepts) {
    if (c.groupPathIds.includes(id)) result.add(c.id);
  }
  return result;
}

export function dropTarget(model: GraphModel, moving: Set<string>, p: Point) {
  return [...model.containers].reverse().find(box =>
    !moving.has(box.id) && Math.abs(box.center.x - p.x) <= box.width / 2 &&
    Math.abs(box.center.y - p.y) <= box.height / 2
  )?.id ?? "";
}

// Freeze automatic positions on the first spatial edit. Group centers provide
// a stable location when the last child leaves.
export function pin(bundle: DatasetBundle, model: GraphModel): DatasetBundle {
  const positions = Object.fromEntries([...model.boundsById].map(([id, b]) => [id, b.center]));
  return { ...bundle, layout: { ...bundle.layout, mode: "manual", positions } };
}

export function place(bundle: DatasetBundle, id: string, point: Point): DatasetBundle {
  return { ...bundle, layout: { ...bundle.layout, mode: "manual",
    positions: { ...bundle.layout?.positions, [id]: point } } };
}

export function moveEntity(bundle: DatasetBundle, model: GraphModel, id: string, target: string, delta: Point) {
  const moving = members(model, id);
  const tree = groupTree(bundle.subject.groups);
  if (moving.has(target) || (target && !tree.has(target))) return bundle;
  const next = structuredClone(pin(bundle, model));
  const groups = next.subject.groups;
  const entry = groupTree(groups).get(id);
  if (entry && entry.parent !== target) {
    const siblings = entry.parent ? groupTree(groups).get(entry.parent)!.group.subgroups! : groups;
    siblings.splice(siblings.indexOf(entry.group), 1);
    const destination = target ? (groupTree(groups).get(target)!.group.subgroups ??= []) : groups;
    destination.push(entry.group);
    if (target && next.layout?.groups) delete next.layout.groups[id];
  }
  const after = groupTree(groups);
  for (const c of next.concepts.concepts) {
    if (!moving.has(c.id)) continue;
    const parent = c.id === id ? target : c.subgroupId ?? c.groupId;
    c.groupId = after.get(parent)?.root ?? "";
    c.subgroupId = parent && parent !== c.groupId ? parent : undefined;
  }
  for (const [group, hint] of Object.entries(next.layout?.groups ?? {})) {
    if (hint.anchorConceptId && !next.concepts.concepts.some(c => c.id === hint.anchorConceptId && c.groupId === group))
      delete hint.anchorConceptId;
  }
  for (const key of moving) {
    const p = model.boundsById.get(key)!.center;
    next.layout!.positions![key] = { x: p.x + delta.x, y: p.y + delta.y };
  }
  return next;
}

export function manualContainers(bundle: DatasetBundle, points: Map<string, Point>, colors: Map<string, string>) {
  const boxes: GroupContainer[] = [];
  const direct = new Map<string, Concept[]>();
  for (const c of bundle.concepts.concepts) {
    const key = c.subgroupId ?? c.groupId;
    const list = direct.get(key) ?? [];
    list.push(c);
    direct.set(key, list);
  }
  function boxFor(group: Group, depth: number, color: string): GroupContainer {
    const children = (group.subgroups ?? []).map(g => boxFor(g, depth + 1, color));
    const parts = [...children, ...(direct.get(group.id) ?? []).map(c => ({
      center: points.get(c.id)!, width: 222, height: 68,
    }))];
    const top = depth === 0 ? 62 : depth === 1 ? 42 : 34;
    const pad = depth === 0 ? 22 : depth === 1 ? 16 : 12;
    let center = bundle.layout?.positions?.[group.id] ?? { x: boxes.length * 320, y: 0 };
    let width = 222 + 2 * pad, height = 68 + top + pad;
    if (parts.length) {
      const left = Math.min(...parts.map(p => p.center.x - p.width / 2)) - pad;
      const right = Math.max(...parts.map(p => p.center.x + p.width / 2)) + pad;
      const upper = Math.min(...parts.map(p => p.center.y - p.height / 2)) - top;
      const lower = Math.max(...parts.map(p => p.center.y + p.height / 2)) + pad;
      center = { x: (left + right) / 2, y: (upper + lower) / 2 };
      width = right - left;
      height = lower - upper;
    }
    const box = { id: group.id, name: group.name, depth, color, center, width, height };
    boxes.push(box);
    return box;
  }
  for (const g of bundle.subject.groups) boxFor(g, 0, colors.get(g.id)!);
  return boxes.sort((a, b) => a.depth - b.depth);
}
