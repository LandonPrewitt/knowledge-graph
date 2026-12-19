/**
 * Dialog: animated modal window (backdrop fade, panel scale-in) for forms such as
 * "New mind map", and the base of ConfirmDialog.
 *
 * While open it traps Tab inside the panel, closes on Escape or a click on the
 * backdrop, stops the page behind it from scrolling, and afterwards returns focus
 * to whatever had it before. Initial focus goes to `initialFocus`, else the first
 * field or button in the body, else the panel. A close (X) IconButton sits in the
 * top-right corner unless `closeLabel={false}`.
 *
 * @example
 *   <Dialog open={creating} onClose={() => setCreating(false)} title="New mind map">
 *     <form onSubmit={create}>…</form>
 *   </Dialog>
 */
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from "react";

import { cn } from "../../lib/cn";
import { XIcon } from "../icons/x";
import { Portal } from "./floating";
import { IconButton } from "./IconButton";

export interface DialogProps {
  open: boolean;
  /** Called on Escape, backdrop click and the close button. */
  onClose: () => void;
  title: ReactNode;
  /** Short supporting text under the title (linked with aria-describedby). */
  description?: ReactNode;
  children?: ReactNode;
  /** "alertdialog" for confirmations that interrupt the user. Default "dialog". */
  role?: "dialog" | "alertdialog";
  initialFocus?: RefObject<HTMLElement | null>;
  /** Accessible name of the corner close button, or false to hide it. Default "Close". */
  closeLabel?: string | false;
  /** Ignore Escape and backdrop clicks (e.g. while saving). */
  dismissable?: boolean;
  /** Compact panel sizing for small confirmations. */
  compact?: boolean;
  /** Classes for the panel (width etc.). */
  className?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openCount = 0;
function lockScroll() {
  if (openCount++ > 0) return;
  const html = document.documentElement;
  const gap = window.innerWidth - html.clientWidth;
  html.style.overflow = "hidden";
  if (gap > 0) html.style.paddingRight = `${gap}px`;
}
function unlockScroll() {
  if (--openCount > 0) return;
  const html = document.documentElement;
  html.style.overflow = "";
  html.style.paddingRight = "";
}

export function Dialog(props: DialogProps) {
  return (
    <Portal>
      <AnimatePresence>{props.open && <DialogPanel key="dialog" {...props} />}</AnimatePresence>
    </Portal>
  );
}

function DialogPanel({
  onClose,
  title,
  description,
  children,
  role = "dialog",
  initialFocus,
  closeLabel = "Close",
  dismissable = true,
  compact = false,
  className,
}: DialogProps) {
  const titleId = useId();
  const descId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, dismissable });
  latest.current = { onClose, dismissable };

  const isPresent = useIsPresent();
  const release = useRef<(() => void) | null>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    lockScroll();
    const target =
      initialFocus?.current ?? body.current?.querySelector<HTMLElement>(FOCUSABLE) ?? panel.current;
    target?.focus({ preventScroll: true });
    let released = false;
    release.current = () => {
      if (released) return;
      released = true;
      unlockScroll();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
    return () => release.current?.();
  }, []);

  // Give focus and scrolling back as soon as the exit animation starts.
  useEffect(() => {
    if (!isPresent) release.current?.();
  }, [isPresent]);

  // A focused control that becomes disabled (a reset button, say) drops focus to the page,
  // where the panel can't hear keys. The next key press brings focus back.
  useEffect(() => {
    if (!isPresent) return;
    const recover = (e: globalThis.KeyboardEvent) => {
      if (document.activeElement && document.activeElement !== document.body) return;
      if ([...document.querySelectorAll('[aria-modal="true"]')].at(-1) !== panel.current) return;
      panel.current?.focus({ preventScroll: true });
      if (e.key === "Escape" && latest.current.dismissable) latest.current.onClose();
    };
    document.addEventListener("keydown", recover);
    return () => document.removeEventListener("keydown", recover);
  }, [isPresent]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isPresent) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      if (latest.current.dismissable) latest.current.onClose();
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const nodes = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (n) => n.offsetParent !== null || n === document.activeElement,
    );
    if (!nodes.length) {
      e.preventDefault();
      return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className={cn("fixed inset-0 z-500 grid place-items-center p-4", !isPresent && "pointer-events-none")}
      onKeyDown={onKeyDown}
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={() => latest.current.dismissable && latest.current.onClose()}
      />
      <motion.div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 4 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "relative max-h-[calc(100dvh-2rem)] w-full overflow-auto rounded-card border border-line bg-surface font-sans text-ink shadow-popover outline-none",
          compact ? "max-w-xs p-4" : "max-w-md p-5",
          className,
        )}
      >
        <h2
          id={titleId}
          className={cn(
            "leading-snug font-semibold",
            compact ? "text-base" : "text-lg",
            closeLabel !== false && "pr-9",
          )}
        >
          {title}
        </h2>
        {description && (
          <p id={descId} className={cn("text-sm text-muted", compact ? "mt-1" : "mt-1.5")}>
            {description}
          </p>
        )}
        {closeLabel !== false && (
          <IconButton
            icon={XIcon}
            label={closeLabel}
            variant="ghost"
            size="sm"
            className="absolute top-3.5 right-3.5"
            onClick={onClose}
          />
        )}
        <div ref={body} className={cn(children != null && (compact ? "mt-3" : "mt-4"))}>
          {children}
        </div>
      </motion.div>
    </div>
  );
}
