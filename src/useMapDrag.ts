import { useRef, useState, type PointerEvent } from "react";
import type { DatasetBundle, Point } from "./schema";
import type { GraphModel } from "./engine/graphModel";
import { dropTarget, members, moveEntity } from "./engine/spatial";
import { snapGroupDrag, type AlignmentGuide } from "./engine/snap";

type Camera = Point & { k: number };
type Gesture = {
  pointer: number;
  start: Point;
  cam: Camera;
  moved: boolean;
  id?: string;
  moving: Set<string>;
};
type Preview = { moving: Set<string>; delta: Point; target: string; guides: AlignmentGuide[] };
type Event = PointerEvent<SVGSVGElement>;

export function useMapDrag(
  model: GraphModel, bundle: DatasetBundle, enabled: boolean,
  camera: { current: Camera }, pan: (cam: Camera) => void,
  save: (bundle: DatasetBundle) => Promise<unknown>,
) {
  const drag = useRef<Gesture | null>(null);
  const [preview, show] = useState<Preview | null>(null);

  function start(e: Event) {
    if (e.button !== 0 || drag.current || !e.isPrimary) return;
    const node = (e.target as Element).closest("[data-concept],[data-cluster]");
    const id = enabled && node ? node.getAttribute("data-concept") ?? node.getAttribute("data-cluster") : null;
    drag.current = {
      pointer: e.pointerId, start: { x: e.clientX, y: e.clientY }, cam: camera.current, moved: false,
      id: id ?? undefined, moving: id ? members(model, id) : new Set(),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function update(e: Event) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const x = e.clientX - d.start.x, y = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(x, y) <= 4) return;
    d.moved = true;
    if (!d.id) {
      pan({ ...d.cam, x: d.cam.x + x, y: d.cam.y + y });
      return;
    }
    const cam = camera.current;
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    const pointer = {
      x: (e.clientX - rect.left - cam.x) / cam.k,
      y: (e.clientY - rect.top - cam.y) / cam.k,
    };
    const rawDelta = { x: x / cam.k, y: y / cam.k };
    const target = e.shiftKey ? "" : dropTarget(model, d.moving, pointer);
    const { delta, guides } = e.altKey
      ? { delta: rawDelta, guides: [] }
      : snapGroupDrag(model, d.id, d.moving, target, rawDelta, cam.k);
    const next = { delta, target, moving: d.moving, guides };
    show(next);
    return next;
  }

  function cancel(e: Event) {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current = null;
    show(null);
  }

  function finish(e: Event) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return false;
    const result = update(e);
    drag.current = null;
    if (result && d.id && enabled) {
      void save(moveEntity(bundle, model, d.id, result.target, result.delta))
        .finally(() => show(null));
    } else show(null);
    return !d.moved;
  }

  function position(id: string, p: Point) {
    if (!preview?.moving.has(id)) return p;
    return { x: p.x + preview.delta.x, y: p.y + preview.delta.y };
  }

  return { start, update, cancel, finish, position, preview, drag };
}
