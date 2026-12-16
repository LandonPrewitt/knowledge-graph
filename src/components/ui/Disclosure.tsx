/**
 * Disclosure: a show/hide section with a smooth height animation. Replaces native
 * <details>/<summary> (whose open/close is instant and whose marker is a browser
 * triangle).
 *
 * The header is a real button (aria-expanded, aria-controls) holding `title` and a
 * chevron that turns when open. `actions` render beside the header button, not
 * inside it, so extra buttons there stay valid and clickable. Works uncontrolled
 * (`defaultOpen`) or controlled (`open` + `onOpenChange`). Styling is minimal on
 * purpose; pass classes for the look of each place it is used.
 *
 * @example
 *   <Disclosure
 *     title={<>Connections <small>{count}</small></>}
 *     open={!!expanded.connections}
 *     onOpenChange={(open) => setExpanded((old) => ({ ...old, connections: open }))}
 *     actions={<IconButton icon={PlusIcon} label="Add connection" size="sm" variant="ghost" onClick={add} />}
 *   >
 *     {list}
 *   </Disclosure>
 */
import { AnimatePresence, motion } from "motion/react";
import { useId, useState, type ReactNode } from "react";

import { cn } from "../../lib/cn";
import { ChevronDownIcon } from "../icons/chevron-down";

export interface DisclosureProps {
  title: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controls shown at the end of the header row (outside the toggle button). */
  actions?: ReactNode;
  className?: string;
  /** Classes for the header toggle button. */
  headerClassName?: string;
  /** Classes for the content wrapper. */
  contentClassName?: string;
  /** Put the chevron before the title instead of after it. */
  chevronStart?: boolean;
}

export function Disclosure({
  title,
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  actions,
  className,
  headerClassName,
  contentClassName,
  chevronStart = false,
}: DisclosureProps) {
  const id = useId();
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const toggle = () => {
    if (openProp === undefined) setOpenState(!open);
    onOpenChange?.(!open);
  };

  const chevron = (
    <ChevronDownIcon
      size={16}
      aria-hidden="true"
      className={cn("text-muted transition-transform duration-200", !open && "-rotate-90")}
    />
  );

  return (
    <div className={className} data-open={open || undefined}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={toggle}
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            headerClassName,
          )}
        >
          {chevronStart && chevron}
          <span className="min-w-0 flex-1">{title}</span>
          {!chevronStart && chevron}
        </button>
        {actions}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className={contentClassName}>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
