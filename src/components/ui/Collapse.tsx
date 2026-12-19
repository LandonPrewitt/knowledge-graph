/**
 * Collapse: content that grows open and shrinks shut. It animates only when `open`
 * changes, not when it first appears. Disclosure pairs it with a header button; use it
 * directly when the button that opens it lives somewhere else, and give that button
 * aria-expanded plus aria-controls pointing at `id`.
 *
 * @example
 *   <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}>…</button>
 *   <Collapse id={id} open={open}>{details}</Collapse>
 */
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

export interface CollapseProps {
  open: boolean;
  children: ReactNode;
  id?: string;
  /** Classes for the content wrapper. Put spacing here so it collapses too. */
  className?: string;
}

export function Collapse({ open, children, id, className }: CollapseProps) {
  return (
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
          <div className={className}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
