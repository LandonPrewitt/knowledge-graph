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

export function placeNewNode(bundle: DatasetBundle, model: GraphModel, id: string, parent: string, point: Point) {
  const next = place(bundle, id, point);
  if (parent) arrangeDestination(next, model, parent, id);
  return next;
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
  const concept = model.conceptById.get(id);
  const previous = concept ? concept.subgroupId ?? concept.groupId : entry?.parent;
  if (target && previous !== target) arrangeDestination(next, model, target, id);
  return next;
}

function padding(depth: number) {
  return {
    top: depth === 0 ? 62 : depth === 1 ? 42 : 34,
    pad: depth === 0 ? 22 : depth === 1 ? 16 : 12,
  };
}

// Wrap direct children in centered rows. A subgroup occupies one slot and
// translates as a unit, so any manual arrangement inside it survives.
function arrangeDestination(bundle: DatasetBundle, model: GraphModel, target: string, incoming: string) {
  const positions = bundle.layout!.positions!;
  const tree = groupTree(bundle.subject.groups);
  const parent = new Map<string, string>();
  for (const [id, entry] of tree) parent.set(id, entry.parent);
  for (const c of bundle.concepts.concepts) parent.set(c.id, c.subgroupId ?? c.groupId);
  const ids = [...parent.keys()].filter(id => parent.get(id) === target);
  if (ids.length < 2) return;

  // Measure after reparenting: a subgroup might have gained a new depth
  // or just lost its last concept.
  const boxes = manualContainers(bundle, new Map(Object.entries(positions)), new Map());
  const byId = new Map(boxes.map(box => [box.id, box]));
  const items = ids.map(id => byId.get(id) ?? { id, center: positions[id], width: 222, height: 68 });
  items.sort((a, b) => Number(a.id === incoming) - Number(b.id === incoming) ||
    a.center.y - b.center.y || a.center.x - b.center.x);

  const gap = 22;
  const columns = Math.ceil(Math.sqrt(items.length / 2));
  const rows = [];
  for (let i = 0; i < items.length; i += columns) {
    const children = items.slice(i, i + columns);
    rows.push({
      children,
      width: children.reduce((sum, b) => sum + b.width, 0) + (children.length - 1) * gap,
      height: Math.max(...children.map(b => b.height)),
    });
  }
  const { top, pad } = padding(byId.get(target)!.depth);
  const width = Math.max(...rows.map(r => r.width)) + pad * 2;
  const height = rows.reduce((sum, r) => sum + r.height, 0) + gap * (rows.length - 1) + top + pad;
  const origin = model.boundsById.get(target)!.center;

  // Keep the existing center if possible. If expansion would cover a sibling,
  // slide just the destination clear of it, leaving other branches untouched.
  const obstacles: Obstacle[] = [];
  const directObstacles: Obstacle[] = [];
  // An ancestor also spans the fixed siblings along the path to the target.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let left = width / 2, right = left, above = height / 2, below = above;
  for (let child = target; child; child = parent.get(child)!) {
    const container = parent.get(child)!;
    const siblings = [];
    for (const [id, p] of parent) {
      if (p !== container || id === child) continue;
      const b = byId.get(id) ?? { center: positions[id], width: 222, height: 68 };
      const x1 = b.center.x - b.width / 2, x2 = b.center.x + b.width / 2;
      const y1 = b.center.y - b.height / 2, y2 = b.center.y + b.height / 2;
      siblings.push({ x1, x2, y1, y2 });
      const obstacle = {
        x1: x1 - right - gap, x2: x2 + left + gap,
        y1: y1 - below - gap, y2: y2 + above + gap,
      };
      directObstacles.push({ ...obstacle });
      // Moving the destination cannot clear an edge already spanned by
      // stationary siblings. Leave a smaller gap for tightly packed maps.
      if (maxX > x1) obstacle.x1 = -Infinity;
      if (minX < x2) obstacle.x2 = Infinity;
      if (maxY > y1) obstacle.y1 = -Infinity;
      if (minY < y2) obstacle.y2 = Infinity;
      obstacles.push(obstacle);
    }
    if (!container) break;
    const inset = padding(byId.get(container)!.depth);
    for (const b of siblings) {
      minX = Math.min(minX, b.x1);
      maxX = Math.max(maxX, b.x2);
      minY = Math.min(minY, b.y1);
      maxY = Math.max(maxY, b.y2);
    }
    minX -= inset.pad;
    maxX += inset.pad;
    minY -= inset.top;
    maxY += inset.pad;
    left += inset.pad;
    right += inset.pad;
    above += inset.top;
    below += inset.pad;
  }
  // Existing overlaps can make clearing every ancestor impossible.
  const center = nearestClearPoint(origin, obstacles)
    ?? nearestClearPoint(origin, obstacles.map(b => ({
      x1: b.x1 + gap - 1, x2: b.x2 - gap + 1,
      y1: b.y1 + gap - 1, y2: b.y2 - gap + 1,
    })))
    ?? nearestClearPoint(origin, directObstacles)!;
  const shifts = new Map<string, Point>();
  let y = center.y - height / 2 + top;
  for (const row of rows) {
    let x = center.x - row.width / 2;
    for (const item of row.children) {
      shifts.set(item.id, {
        x: x + item.width / 2 - item.center.x,
        y: y + row.height / 2 - item.center.y,
      });
      x += item.width + gap;
    }
    y += row.height + gap;
  }
  // groupTree visits parents first, then parent lists all the concepts.
  for (const [id, p] of parent) {
    const shift = shifts.get(id) ?? shifts.get(p);
    if (!shift) continue;
    shifts.set(id, shift);
    const old = byId.get(id)?.center ?? positions[id];
    positions[id] = { x: old.x + shift.x, y: old.y + shift.y };
  }
  positions[target] = center;
}

type Obstacle = { x1: number; x2: number; y1: number; y2: number };

// The closest clear point is on the original column or a rectangle edge.
// Sweep blocked vertical intervals for each candidate, nearest columns first.
function nearestClearPoint(origin: Point, obstacles: Obstacle[]) {
  const columns = new Set([origin.x, ...obstacles.flatMap(b => [b.x1, b.x2])]);
  const byTop = obstacles.slice().sort((a, b) => a.y1 - b.y1);
  const byBottom = obstacles.slice().sort((a, b) => b.y2 - a.y2);
  let best: Point | undefined;
  let distance = Infinity;
  const dx = (x: number) => Math.abs(x - origin.x);
  for (const x of [...columns].filter(Number.isFinite).sort((a, b) => dx(a) - dx(b))) {
    if (dx(x) >= distance) break;
    let top = origin.y, bottom = origin.y;
    for (const b of byTop)
      if (x > b.x1 && x < b.x2 && bottom > b.y1 && bottom < b.y2) bottom = b.y2;
    for (const b of byBottom)
      if (x > b.x1 && x < b.x2 && top > b.y1 && top < b.y2) top = b.y1;
    const y = origin.y - top < bottom - origin.y ? top : bottom;
    const candidate = Math.hypot(dx(x), y - origin.y);
    if (candidate < distance) {
      distance = candidate;
      best = { x, y };
    }
  }
  return best;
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
    const { top, pad } = padding(depth);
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
