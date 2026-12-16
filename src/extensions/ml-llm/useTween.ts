import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/**
 * Smoothly tweens an array of numbers towards `target` (ease-out, `ms` long) so
 * figures drawn from them glide instead of jumping. Starts from zero when
 * `fromZero` is set (a grow-in on first render). Honours reduced motion.
 */
export function useTween(target: number[], ms = 450, fromZero = false): number[] {
  const reduce = useReducedMotion();
  const [current, setCurrent] = useState(() =>
    fromZero && !reduce ? target.map(() => 0) : target,
  );
  const shown = useRef(current);
  const key = target.join(",");
  useEffect(() => {
    if (reduce) {
      shown.current = target;
      setCurrent(target);
      return;
    }
    const from = shown.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const e = 1 - (1 - t) ** 3;
      const next = target.map((v, i) => (from[i] ?? 0) + (v - (from[i] ?? 0)) * e);
      shown.current = next;
      setCurrent(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // `key` stands in for the array's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce, ms]);
  return current;
}
