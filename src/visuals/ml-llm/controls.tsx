/**
 * Small custom controls for the ML/LLM visuals, replacing native range inputs and
 * plain option buttons with themed, animated versions.
 *
 * @example
 *   <Slider label="Temperature" value={t} min={0.5} max={4} step={0.5}
 *     valueText={t + "×"} onChange={setT} />
 *   <Segmented label="Bits per weight" value={bits} options={[2, 4, 8]} onChange={setBits} />
 *   <Legend items={[{ color: "var(--mint)", label: "Teacher" }]} />
 * Figures that should glide between values use useTween (./useTween.ts).
 */
import { motion } from "motion/react";
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { cn } from "../../lib/cn";

const snap = (v: number, min: number, max: number, step: number) =>
  +Math.min(max, Math.max(min, min + Math.round((v - min) / step) * step)).toFixed(6);

/** A labelled custom slider: role="slider" with full keyboard and pointer support. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  valueText,
  onChange,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueText: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const pct = ((value - min) / (max - min)) * 100;

  const fromPointer = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const next = snap(min + ((clientX - box.left) / box.width) * (max - min), min, max, step);
    if (next !== value) onChange(next);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = Math.max(step, snap((max - min) / 10, 0, max - min, step));
    const next: Record<string, number> = {
      ArrowRight: value + step,
      ArrowUp: value + step,
      ArrowLeft: value - step,
      ArrowDown: value - step,
      PageUp: value + big,
      PageDown: value - big,
      Home: min,
      End: max,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    const v = snap(next[e.key], min, max, step);
    if (v !== value) onChange(v);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-4 font-semibold">
        <span id={id}>{label}</span>
        <span className="shrink-0 font-mono text-base text-accent tabular-nums">{valueText}</span>
      </div>
      <div
        ref={track}
        className="group relative mt-3 flex h-6 cursor-pointer touch-none items-center select-none"
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          // Stop the follow-up mousedown from moving focus away from the thumb.
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          fromPointer(e.clientX);
          e.currentTarget.querySelector<HTMLElement>("[role=slider]")?.focus({ preventScroll: true });
        }}
        onPointerMove={(e) => dragging && fromPointer(e.clientX)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div
            className={cn(
              "h-full rounded-full bg-accent motion-reduce:transition-none",
              !dragging && "transition-[width] duration-200",
            )}
            style={{ width: pct + "%" }}
          />
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-labelledby={id}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={valueText}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute top-1/2 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-accent shadow-raised",
            "transition-[left,scale,box-shadow] duration-200 group-hover:scale-115 motion-reduce:transition-none",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            dragging && "scale-125 transition-[scale,box-shadow]",
          )}
          style={{ left: pct + "%" }}
        />
      </div>
    </div>
  );
}

/** A labelled row of exclusive choices with a sliding highlight behind the active one. */
export function Segmented({
  label,
  value,
  options,
  labels = options.map(String),
  onChange,
}: {
  label: ReactNode;
  value: number;
  options: number[];
  labels?: string[];
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <strong id={id} className="font-semibold">
        {label}
      </strong>
      <div
        role="group"
        aria-labelledby={id}
        className="mt-2.5 flex gap-1 rounded-card border border-line bg-canvas p-1"
      >
        {options.map((n, k) => {
          const on = value === n;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(n)}
              className={cn(
                "relative flex-1 cursor-pointer rounded-md py-2 text-[15px] transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                on ? "text-on-accent" : "hover:bg-accent/7 hover:text-accent",
              )}
            >
              {on && (
                <motion.span
                  layoutId={id + "-pill"}
                  transition={{ type: "spring", stiffness: 520, damping: 40 }}
                  className="absolute inset-0 rounded-md bg-accent"
                />
              )}
              <span className="relative">{labels[k]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type LegendItem = {
  color: string;
  label: ReactNode;
  /** "bar" (default) a filled block, "line" a stroke, "dot" a point. */
  mark?: "bar" | "line" | "dot";
};

/** Colour key for a figure: a swatch beside each word. */
export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
      {items.map(({ color, label, mark = "bar" }, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cn(
              "inline-block",
              mark === "bar" && "h-2.5 w-4 rounded-[3px]",
              mark === "line" && "h-[3px] w-5 rounded-full",
              mark === "dot" && "size-2.5 rounded-full",
            )}
            style={{ background: color }}
          />
          {label}
        </span>
      ))}
    </span>
  );
}
