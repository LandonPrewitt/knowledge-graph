import { useState, useRef, useLayoutEffect, type ReactNode } from "react";
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
export default function Split({
  children,
  guide,
}: {
  children: [ReactNode, ReactNode];
  guide: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ stack: false, total: 1400 });
  const [ratios, setRatios] = useState<{ wide?: number; tall?: number }>({});
  const { stack, total } = dims;
  const axis = stack ? "tall" : "wide",
    min = stack ? 195 : 275,
    max = stack ? total - 235 : Math.min(total * 0.6, total - 380);
  const normal = stack
    ? (guide ? 0.52 : 0.4) * total
    : guide
      ? clamp(total * 0.25, 370, 500)
      : clamp(total * 0.2, 320, 405);
  const extent = Math.round(
    clamp(
      ratios[axis] === undefined ? normal : ratios[axis]! * total,
      min,
      max,
    ),
  );
  const change = (n?: number) =>
    setRatios((old) => ({
      ...old,
      [axis]: n === undefined ? undefined : clamp(n, min, max) / total,
    }));
  useLayoutEffect(() => {
    const el = box.current!;
    function measure() {
      const stack = window.matchMedia("(max-width: 880px)").matches;
      setDims({ stack, total: stack ? el.clientHeight : el.clientWidth });
    }
    // Size the map before its first camera fit, including the stacked layout.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      className="graphbody"
      ref={box}
      style={{ "--panel": extent + "px" } as React.CSSProperties}
    >
      {children[0]}
      <div
        role="separator"
        className="divider"
        tabIndex={0}
        aria-label="Resize details panel"
        title="Drag to resize · Double-click to reset"
        aria-orientation={stack ? "horizontal" : "vertical"}
        aria-valuenow={extent}
        aria-valuemin={min}
        aria-valuemax={Math.round(max)}
        aria-valuetext={extent + " pixels"}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const r = box.current!.getBoundingClientRect();
          change((stack ? e.clientY - r.top : r.right - e.clientX) - 7);
        }}
        onDoubleClick={() => change()}
        onKeyDown={(e) => {
          const delta = e.shiftKey ? 64 : 20;
          const key = e.key;
          if (key === "Home") change(min);
          else if (key === "End") change(max);
          else if (key === "Enter") change();
          else if (key === (stack ? "ArrowDown" : "ArrowLeft"))
            change(extent + delta);
          else if (key === (stack ? "ArrowUp" : "ArrowRight"))
            change(extent - delta);
          else return;
          e.preventDefault();
        }}
      >
        <i />
      </div>
      {children[1]}
    </div>
  );
}
