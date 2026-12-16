// UseAnimations "zoomOut" (https://useanimations.com), used because Lucide Animated has no fitting icon.
// Imported with: node scripts/add-icon.mjs --ua zoomOut zoom-out
import type { MouseEvent } from "react";
import { forwardRef, useImperativeHandle, useRef } from "react";
import UseAnimations, { type EventProps } from "react-useanimations";
import animation from "react-useanimations/lib/zoomOut";

import { cn } from "../../lib/cn";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";

// The player only reads defaultPrevented from the events it is given.
// UseAnimations artwork has more padding than Lucide icons, so it is drawn larger
// and pulled back with a negative margin to keep the same layout box.
const SCALE = 1.3;
const syntheticEvent = { defaultPrevented: false } as unknown as MouseEvent<HTMLElement>;

const ZoomOutIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size = 28, ...props }, ref) => {
    const events = useRef<EventProps | null>(null);
    const isControlledRef = useRef(false);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => events.current?.onMouseEnter(syntheticEvent),
        stopAnimation: () => events.current?.onMouseLeave(syntheticEvent),
      };
    });

    return (
      <UseAnimations
        animation={animation}
        interaction="hover"
        size={Math.round(size * SCALE)}
        className={cn("inline-flex shrink-0", className)}
        {...props}
        style={{ margin: (size - Math.round(size * SCALE)) / 2, ...props.style }}
        render={(eventProps, animationProps) => {
          events.current = eventProps;
          return (
            <span
              {...animationProps}
              {...eventProps}
              onMouseEnter={(e) => {
                onMouseEnter?.(e);
                if (!isControlledRef.current) eventProps.onMouseEnter(e);
              }}
              onMouseLeave={(e) => {
                onMouseLeave?.(e);
                if (!isControlledRef.current) eventProps.onMouseLeave(e);
              }}
            />
          );
        }}
      />
    );
  }
);

ZoomOutIcon.displayName = "ZoomOutIcon";

export { ZoomOutIcon };
