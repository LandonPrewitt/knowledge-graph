import { useLayoutEffect, useRef, useState } from "react";

type Camera = { x: number; y: number; k: number };
export const overscan = 96;

export function cameraTransform({ x, y, k }: Camera) {
  return `translate(${x + overscan} ${y + overscan}) scale(${k})`;
}

// Keep the SVG and grid under the pointer without reconciling the whole graph
// for each event. Refresh labels and visible nodes before reaching the margin.
export function useCamera() {
  const camRef = useRef<Camera>({ x: 0, y: 0, k: 1 });
  const layer = useRef<SVGSVGElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const tooltipPoint = useRef<{ x: number; y: number } | undefined>(undefined);
  const percentage = useRef<HTMLSpanElement>(null);
  const rendered = useRef(camRef.current);
  const timer = useRef(0);
  const [, refresh] = useState(0);
  const cam = camRef.current;
  useLayoutEffect(() => {
    rendered.current = cam;
    if (layer.current) layer.current.style.transform = "";
  });
  useLayoutEffect(() => () => clearTimeout(timer.current), []);

  function move(next: Camera | ((c: Camera) => Camera)) {
    clearTimeout(timer.current);
    camRef.current = typeof next === "function" ? next(camRef.current) : next;
    refresh(n => n + 1);
  }

  function track(next: Camera, { w, h }: { w: number; h: number }) {
    camRef.current = next;
    const base = rendered.current;
    const scale = next.k / base.k;
    if (layer.current) {
      const x = next.x - base.x * scale;
      const y = next.y - base.y * scale;
      layer.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    }
    if (grid.current) {
      const gap = Math.max(13, next.k * 42);
      grid.current.style.backgroundSize = `${gap}px ${gap}px`;
      grid.current.style.backgroundPosition = `${next.x}px ${next.y}px`;
    }
    const point = tooltipPoint.current;
    if (tooltip.current && point) {
      tooltip.current.style.left = next.x + point.x * next.k + "px";
      tooltip.current.style.top = next.y + (point.y - 34) * next.k - 8 + "px";
    }
    if (percentage.current) percentage.current.textContent = Math.round(next.k * 100) + "%";

    const ratio = 1 / scale;
    const dx = base.x - next.x * ratio;
    const dy = base.y - next.y * ratio;
    clearTimeout(timer.current);
    if (Math.abs(ratio - 1) > 0.1 || dx < -overscan || dy < -overscan ||
        dx + w * ratio > w + overscan || dy + h * ratio > h + overscan) {
      move(next);
    } else {
      timer.current = window.setTimeout(() => move(camRef.current), 85);
    }
  }
  return { cam, camRef, layer, grid, tooltip, tooltipPoint, percentage, move, track };
}
