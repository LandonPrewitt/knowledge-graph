import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the project's theme tokens (see src/index.css) so that,
// for example, `text-ink` is treated as a color and `shadow-popover` as a shadow.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        "canvas", "surface", "ink", "muted", "line", "accent", "on-accent",
        "secondary", "warning", "danger", "danger-soft", "group",
      ],
      radius: ["control", "card"],
      shadow: ["popover", "raised"],
      font: ["sans", "serif", "mono"],
      ease: ["fluid"],
    },
  },
});

/** Join class names (clsx syntax) and resolve conflicting Tailwind utilities. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
