import { useEffect, useRef, useState } from "react";

/** A number that eases (cubic in-out) toward `target` over `duration` ms on each change. */
export function useTween(target: number, duration: number) {
  const [value, set] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from === target || reduce) {
      current.current = target;
      set(target);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      current.current = from + (target - from) * e;
      set(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
