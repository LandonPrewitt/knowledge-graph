/**
 * Popover: a small floating panel anchored to a trigger, e.g. extra settings or
 * details behind an IconButton. Replaces ad-hoc absolutely positioned popups.
 *
 * Clicking the trigger toggles it. It closes on Escape (focus returns to the
 * trigger), on a press outside, or when `close()` is called from the content.
 * Rendered in a portal, kept on screen, animated in and out. The trigger gets
 * aria-haspopup="dialog" and aria-expanded; the panel is a non-modal dialog.
 * Works uncontrolled or controlled (`open` + `onOpenChange`).
 *
 * @example
 *   <Popover
 *     label="Map settings"
 *     trigger={<IconButton icon={SettingsIcon} label="Map settings" />}
 *     placement="bottom-end"
 *   >
 *     {(close) => <MapSettings onDone={close} />}
 *   </Popover>
 */
import { AnimatePresence, motion } from "motion/react";
import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

import { cn } from "../../lib/cn";
import { mergeRefs, originFor, Portal, popIn, useAnchored, useOutsidePress, type Placement } from "./floating";

export interface PopoverProps {
  /** One element that accepts ref and onClick, usually an IconButton. */
  trigger: ReactElement;
  /** Panel content, or a function that receives `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
  /** Accessible name of the panel. */
  label?: string;
  placement?: Placement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Classes for the panel. */
  className?: string;
}

type TriggerProps = {
  ref?: Ref<HTMLElement>;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  "aria-expanded"?: boolean;
  "aria-haspopup"?: "dialog";
  "aria-controls"?: string;
};

export function Popover({
  trigger,
  children,
  label,
  placement = "bottom-start",
  open: openProp,
  onOpenChange,
  className,
}: PopoverProps) {
  const id = useId();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };
  const triggerEl = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const { refs, floatingStyles, placement: actual } = useAnchored({ open, placement, offset: 8 });

  useOutsidePress(open, [() => triggerEl.current, () => panel.current], () => setOpen(false));

  // Move focus into the panel when it opens.
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      const target =
        panel.current?.querySelector<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? panel.current;
      target?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerEl.current?.focus({ preventScroll: true });
  };

  if (!isValidElement<TriggerProps>(trigger)) return trigger;
  const tp = trigger.props;

  return (
    <>
      {cloneElement(trigger, {
        ref: mergeRefs(tp.ref, triggerEl, refs.setReference),
        onClick: (e) => {
          tp.onClick?.(e);
          if (!e.defaultPrevented) setOpen(!open);
        },
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
      })}
      <Portal>
        <AnimatePresence>
          {open && (
            <div ref={refs.setFloating} style={floatingStyles} className="z-400">
              <motion.div
                ref={panel}
                id={id}
                role="dialog"
                aria-label={label}
                tabIndex={-1}
                initial={popIn.initial}
                animate={popIn.animate}
                exit={popIn.exit}
                transition={popIn.transition}
                style={{ transformOrigin: originFor(actual) }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    close();
                  }
                }}
                className={cn(
                  "max-w-[min(24rem,calc(100vw-1rem))] rounded-card border border-line bg-surface p-3 font-sans text-sm text-ink shadow-popover outline-none",
                  className,
                )}
              >
                {typeof children === "function" ? children(close) : children}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>
    </>
  );
}
