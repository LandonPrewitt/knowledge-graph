/**
 * IconButton: the default button of the app, an animated icon with an optional caption.
 *
 * `label` is required: it becomes the button's accessible name (aria-label) and the
 * text of its custom Tooltip. The icon animates while the button is hovered or has
 * keyboard focus. `pressed` turns it into a toggle (aria-pressed) with an accent
 * look. Any other <button> attribute passes through; `type` defaults to "button".
 *
 * Variants (matching the app's existing button looks):
 *   "outline" (default)  bordered surface chip, like the header buttons
 *   "ghost"              no border or fill until hovered, for toolbars and inline actions
 *   "solid"              accent fill, for the single primary action in an area
 *   "danger"             destructive action (red text and border)
 * Sizes: "sm" 28px, "md" 32px (default), "lg" 40px square.
 *
 * @example
 *   import { RefreshCwIcon } from "../icons/refresh-cw";
 *   <IconButton icon={RefreshCwIcon} label="Rescan local mind maps" onClick={rescan} />
 *
 *   <IconButton icon={isDark ? SunIcon : MoonIcon}
 *     label={isDark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggle} />
 *
 *   <IconButton icon={RouteIcon} label="Find path" pressed={pathMode} onClick={togglePath} />
 */
import {
  useRef,
  type ButtonHTMLAttributes,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";

import { cn } from "../../lib/cn";
import type { AnimatedIcon, AnimatedIconHandle } from "../icons/types";
import type { Placement } from "./floating";
import { Tooltip } from "./Tooltip";

export type IconButtonVariant = "outline" | "ghost" | "solid" | "danger";
export type IconButtonSize = "sm" | "md" | "lg";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label" | "aria-pressed"> {
  /** An animated icon component from src/components/icons/. */
  icon: AnimatedIcon;
  /** Accessible name and tooltip text. Keep it short and specific: "Delete concept". */
  label: string;
  /** Show the label below the icon, or supply a shorter caption. */
  caption?: true | string;
  /** Tooltip content when it should differ from `label` (e.g. add a shortcut), or false for none. */
  tooltip?: ReactNode | false;
  tooltipSide?: Placement;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  /** Makes the button a toggle: sets aria-pressed and the pressed look. */
  pressed?: boolean;
  /** Icon size in px when the size preset doesn't fit. */
  iconSize?: number;
  ref?: Ref<HTMLButtonElement>;
}

const sizes: Record<IconButtonSize, { box: string; icon: number }> = {
  sm: { box: "size-7 rounded-md", icon: 15 },
  md: { box: "size-8 rounded-control", icon: 17 },
  lg: { box: "size-10 rounded-card", icon: 20 },
};

const variants: Record<IconButtonVariant, string> = {
  outline:
    "border border-line bg-surface text-muted enabled:hover:border-[color-mix(in_srgb,var(--mint)_45%,var(--line))] enabled:hover:text-accent",
  ghost: "text-muted enabled:hover:bg-accent/10 enabled:hover:text-accent",
  solid: "bg-accent text-on-accent enabled:hover:brightness-110",
  danger:
    "border border-danger-soft/45 text-danger-soft enabled:hover:border-danger-soft enabled:hover:bg-danger-soft/10",
};

const pressedLook = "border-accent/60 bg-accent/12 text-accent";

export function IconButton({
  icon: Icon,
  label,
  caption,
  tooltip,
  tooltipSide,
  variant = "outline",
  size = "md",
  pressed,
  iconSize,
  className,
  type = "button",
  disabled,
  ref,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...rest
}: IconButtonProps) {
  const iconRef = useRef<AnimatedIconHandle>(null);
  const start = () => {
    if (!disabled) iconRef.current?.startAnimation();
  };
  const stop = () => iconRef.current?.stopAnimation();

  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      data-variant={variant}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center transition select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "active:scale-92 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
        sizes[size].box,
        caption && "size-auto min-h-14 min-w-14 flex-col gap-1 px-2 py-1.5 text-xs font-medium whitespace-nowrap",
        variants[variant],
        pressed && variant !== "solid" && pressedLook,
        className,
      )}
      onPointerEnter={(e: PointerEvent<HTMLButtonElement>) => {
        onPointerEnter?.(e);
        if (e.pointerType !== "touch") start();
      }}
      onPointerLeave={(e: PointerEvent<HTMLButtonElement>) => {
        onPointerLeave?.(e);
        stop();
      }}
      onFocus={(e: FocusEvent<HTMLButtonElement>) => {
        onFocus?.(e);
        if (e.currentTarget.matches(":focus-visible")) start();
      }}
      onBlur={(e: FocusEvent<HTMLButtonElement>) => {
        onBlur?.(e);
        stop();
      }}
      {...rest}
    >
      <Icon ref={iconRef} size={iconSize ?? sizes[size].icon} aria-hidden="true" className="pointer-events-none" />
      {caption && <span aria-hidden="true">{caption === true ? label : caption}</span>}
    </button>
  );

  if (tooltip === false) return button;
  return (
    <Tooltip content={tooltip ?? label} side={tooltipSide} describe={tooltip !== undefined && tooltip !== label}>
      {button}
    </Tooltip>
  );
}
