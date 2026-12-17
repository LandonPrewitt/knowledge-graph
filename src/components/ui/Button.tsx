/**
 * Button: a text button, optionally with a leading animated icon. Use it only where
 * words are genuinely needed (form submits like "Create mind map", confirm dialogs,
 * destructive choices); everywhere else prefer IconButton.
 *
 * Same variants as IconButton ("outline" default, "ghost", "solid", "danger") and
 * sizes ("sm" 28px, "md" 32px, "lg" 40px tall). The icon animates on hover and
 * keyboard focus. `type` defaults to "button".
 *
 * @example
 *   <Button variant="solid" icon={CheckIcon} type="submit" disabled={!title}>Create mind map</Button>
 *   <Button variant="danger" icon={TrashIcon} onClick={remove}>Delete</Button>
 */
import { useRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";

import { cn } from "../../lib/cn";
import type { AnimatedIcon, AnimatedIconHandle } from "../icons/types";
import type { IconButtonSize, IconButtonVariant } from "./IconButton";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: AnimatedIcon;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  /** Toggle state (aria-pressed) with the accent look. */
  pressed?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const sizes: Record<IconButtonSize, { box: string; icon: number }> = {
  sm: { box: "h-7 gap-1.5 rounded-md px-2.5 text-xs", icon: 14 },
  md: { box: "h-8 gap-2 rounded-control px-3 text-sm", icon: 16 },
  lg: { box: "h-10 gap-2 rounded-card px-4 text-base", icon: 18 },
};

const variants: Record<IconButtonVariant, string> = {
  outline:
    "border border-line bg-surface text-ink enabled:hover:border-[color-mix(in_srgb,var(--mint)_45%,var(--line))] enabled:hover:text-accent",
  ghost: "text-muted enabled:hover:bg-accent/10 enabled:hover:text-accent",
  solid: "bg-accent font-semibold text-on-accent enabled:hover:brightness-110",
  danger: "bg-danger font-semibold text-white enabled:hover:brightness-110",
};

export function Button({
  icon: Icon,
  variant = "outline",
  size = "md",
  pressed,
  className,
  type = "button",
  disabled,
  children,
  ref,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...rest
}: ButtonProps) {
  const iconRef = useRef<AnimatedIconHandle>(null);
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-pressed={pressed}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center font-sans whitespace-nowrap transition select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "active:scale-97 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
        sizes[size].box,
        variants[variant],
        pressed && variant !== "solid" && "border-accent/60 bg-accent/12 text-accent",
        className,
      )}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (!disabled && e.pointerType !== "touch") iconRef.current?.startAnimation();
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        iconRef.current?.stopAnimation();
      }}
      onFocus={(e) => {
        onFocus?.(e);
        if (!disabled && e.currentTarget.matches(":focus-visible")) iconRef.current?.startAnimation();
      }}
      onBlur={(e) => {
        onBlur?.(e);
        iconRef.current?.stopAnimation();
      }}
      {...rest}
    >
      {Icon && <Icon ref={iconRef} size={sizes[size].icon} aria-hidden="true" className="pointer-events-none" />}
      {children}
    </button>
  );
}
