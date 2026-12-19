// Lucide "list" (https://lucide.dev/icons/list), animated by hand in the style of the
// Lucide Animated icons: neither Lucide Animated nor UseAnimations has a bulleted list.
import type { Variants } from "motion/react";
import { motion, useAnimation } from "motion/react";
import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";

import { cn } from "../../lib/cn";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";

const VARIANTS: Variants = {
  normal: { pathLength: 1, opacity: 1 },
  animate: (row: number) => ({
    pathLength: [0, 1],
    opacity: [0, 1],
    transition: { delay: 0.12 * row, duration: 0.25, opacity: { delay: 0.12 * row, duration: 0.1 } },
  }),
};

const ListIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size = 28, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });

    const handleMouseEnter = useCallback(
      (e: React.MouseEvent<HTMLSpanElement>) => {
        if (isControlledRef.current) onMouseEnter?.(e);
        else controls.start("animate");
      },
      [controls, onMouseEnter],
    );

    const handleMouseLeave = useCallback(
      (e: React.MouseEvent<HTMLSpanElement>) => {
        if (isControlledRef.current) onMouseLeave?.(e);
        else controls.start("normal");
      },
      [controls, onMouseLeave],
    );

    return (
      <span
        className={cn("inline-flex shrink-0", className)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        <svg
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
          width={size}
          xmlns="http://www.w3.org/2000/svg"
        >
          {[6, 12, 18].map((y, row) => (
            <g key={y}>
              <path d={`M3 ${y}h.01`} />
              <motion.path animate={controls} custom={row} d={`M8 ${y}h13`} variants={VARIANTS} />
            </g>
          ))}
        </svg>
      </span>
    );
  },
);

ListIcon.displayName = "ListIcon";

export { ListIcon };
