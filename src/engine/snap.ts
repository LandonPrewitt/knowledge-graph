import type { Point } from "../schema";
import type { GraphModel, GroupContainer } from "./graphModel";
import { groupTree } from "./spatial";

export const SNAP_SCREEN_PX = 10;
const OVERHANG_SCREEN_PX = 18;
const GAP_EPSILON = 1e-6;

export type AlignmentGuide = {
  axis: "vertical" | "horizontal";
  /** World coordinate of the alignment line (x for vertical, y for horizontal) */
  at: number;
  /** Start world coordinate along the line (y for vertical, x for horizontal) */
  from: number;
  /** End world coordinate along the line (y for vertical, x for horizontal) */
  to: number;
  /** Midpoints of the moving and target aligned edges along the line */
  anchors: [number, number];
  /** ID of the sibling group snapped against */
  targetId: string;
};

export type SnapResult = {
  delta: Point;
  guides: AlignmentGuide[];
};

type Rect = { left: number; right: number; top: number; bottom: number };

function rectOf(box: GroupContainer, delta: Point): Rect {
  const cx = box.center.x + delta.x;
  const cy = box.center.y + delta.y;
  return {
    left: cx - box.width / 2,
    right: cx + box.width / 2,
    top: cy - box.height / 2,
    bottom: cy + box.height / 2,
  };
}

type AxisMatch = {
  shift: number;
  at: number;
  gap: number;
  error: number;
  target: { id: string; rect: Rect };
};

function findAxisMatch(
  moving: Rect,
  candidates: { id: string; rect: Rect }[],
  axis: "vertical" | "horizontal",
  threshold: number,
): AxisMatch | null {
  const movingEdges = axis === "vertical" ? [moving.left, moving.right] : [moving.top, moving.bottom];
  let best: AxisMatch | null = null;

  for (const target of candidates) {
    const r = target.rect;
    const gap = axis === "vertical"
      ? Math.max(0, Math.max(moving.top - r.bottom, r.top - moving.bottom))
      : Math.max(0, Math.max(moving.left - r.right, r.left - moving.right));
    const targetEdges = axis === "vertical" ? [r.left, r.right] : [r.top, r.bottom];

    for (const mEdge of movingEdges) {
      for (const tEdge of targetEdges) {
        const error = Math.abs(mEdge - tEdge);
        if (error > threshold) continue;
        const closer = !best
          || gap < best.gap - GAP_EPSILON
          || (Math.abs(gap - best.gap) <= GAP_EPSILON && error < best.error - GAP_EPSILON);
        if (closer) {
          best = { shift: tEdge - mEdge, at: tEdge, gap, error, target };
        }
      }
    }
  }
  return best;
}

export function snapGroupDrag(
  model: GraphModel,
  id: string,
  moving: Set<string>,
  target: string,
  rawDelta: Point,
  zoom: number,
): SnapResult {
  const box = model.containers.find(c => c.id === id);
  if (!box || zoom <= 0) return { delta: rawDelta, guides: [] };

  const tree = groupTree(model.subject.groups);
  const candidates: { id: string; rect: Rect }[] = [];
  for (const other of model.containers) {
    if (other.id === id || moving.has(other.id)) continue;
    if (tree.get(other.id)?.parent !== target) continue;
    candidates.push({ id: other.id, rect: rectOf(other, { x: 0, y: 0 }) });
  }
  if (!candidates.length) return { delta: rawDelta, guides: [] };

  const threshold = SNAP_SCREEN_PX / zoom;
  const rawRect = rectOf(box, rawDelta);
  const vMatch = findAxisMatch(rawRect, candidates, "vertical", threshold);
  const hMatch = findAxisMatch(rawRect, candidates, "horizontal", threshold);

  const delta: Point = {
    x: rawDelta.x + (vMatch?.shift ?? 0),
    y: rawDelta.y + (hMatch?.shift ?? 0),
  };

  const snappedRect = rectOf(box, delta);
  const overhang = OVERHANG_SCREEN_PX / zoom;
  const guides: AlignmentGuide[] = [];

  if (vMatch) {
    const r = vMatch.target.rect;
    guides.push({
      axis: "vertical",
      at: vMatch.at,
      from: Math.min(snappedRect.top, r.top) - overhang,
      to: Math.max(snappedRect.bottom, r.bottom) + overhang,
      anchors: [(snappedRect.top + snappedRect.bottom) / 2, (r.top + r.bottom) / 2],
      targetId: vMatch.target.id,
    });
  }
  if (hMatch) {
    const r = hMatch.target.rect;
    guides.push({
      axis: "horizontal",
      at: hMatch.at,
      from: Math.min(snappedRect.left, r.left) - overhang,
      to: Math.max(snappedRect.right, r.right) + overhang,
      anchors: [(snappedRect.left + snappedRect.right) / 2, (r.left + r.right) / 2],
      targetId: hMatch.target.id,
    });
  }

  return { delta, guides };
}
