import type { ForwardRefExoticComponent, HTMLAttributes, RefAttributes } from "react";

/** Imperative handle every animated icon exposes (Lucide Animated convention). */
export interface AnimatedIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

/** Props every animated icon accepts: span attributes plus a pixel size. */
export interface AnimatedIconProps extends HTMLAttributes<HTMLSpanElement> {
  size?: number;
}

/** Any icon component in this folder, e.g. `RefreshCwIcon`. */
export type AnimatedIcon = ForwardRefExoticComponent<
  AnimatedIconProps & RefAttributes<AnimatedIconHandle>
>;
