/**
 * Shared option list used by Select and Combobox (internal; not imported by app code).
 */
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref } from "react";

import { cn } from "../../lib/cn";
import { CheckIcon } from "../icons/check";
import { originFor, Portal, popIn, type Placement } from "./floating";

export interface ListItem {
  value: string;
  label: ReactNode;
  textValue?: string;
  disabled?: boolean;
  /** Indent level for tree-like lists (0 = flush). */
  depth?: number;
  /** Small secondary text shown after the label. */
  hint?: ReactNode;
  /** Index of the group this item belongs to, or -1. */
  group: number;
}

export interface ListboxPopupProps {
  open: boolean;
  id: string;
  items: ListItem[];
  groups: ReactNode[];
  activeIndex: number;
  selectedValue?: string | null;
  floatingRef: Ref<HTMLDivElement>;
  floatingStyles: CSSProperties;
  placement: Placement;
  onPick: (index: number) => void;
  onHover: (index: number) => void;
  empty?: ReactNode;
  className?: string;
  label?: string;
  labelledBy?: string;
}

export const optionId = (listId: string, index: number) => `${listId}-opt-${index}`;

export function ListboxPopup({
  open,
  id,
  items,
  groups,
  activeIndex,
  selectedValue,
  floatingRef,
  floatingStyles,
  placement,
  onPick,
  onHover,
  empty,
  className,
  label,
  labelledBy,
}: ListboxPopupProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const rows: ReactNode[] = [];
  let currentGroup = -1;
  let groupRows: ReactNode[] = [];
  const flush = () => {
    if (currentGroup >= 0) {
      const labelId = `${id}-group-${currentGroup}`;
      rows.push(
        <div key={labelId} role="group" aria-labelledby={labelId}>
          <div
            id={labelId}
            className="px-2.5 pt-2 pb-1 font-mono text-[11px] tracking-[0.08em] text-muted uppercase"
          >
            {groups[currentGroup]}
          </div>
          {groupRows}
        </div>,
      );
    } else rows.push(...groupRows);
    groupRows = [];
  };

  items.forEach((item, index) => {
    if (item.group !== currentGroup) {
      flush();
      currentGroup = item.group;
    }
    const selected = selectedValue != null && item.value === selectedValue;
    const active = index === activeIndex;
    groupRows.push(
      <div
        key={item.value + ":" + index}
        id={optionId(id, index)}
        data-index={index}
        role="option"
        aria-selected={selected}
        aria-disabled={item.disabled || undefined}
        onPointerMove={() => !item.disabled && index !== activeIndex && onHover(index)}
        onClick={() => !item.disabled && onPick(index)}
        style={item.depth ? { paddingLeft: 10 + item.depth * 14 } : undefined}
        className={cn(
          "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 transition-colors duration-100",
          active && "bg-accent/14",
          selected && "font-semibold text-accent",
          item.disabled && "cursor-not-allowed opacity-45",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.hint != null && <span className="shrink-0 text-xs font-normal text-muted">{item.hint}</span>}
        <CheckIcon
          size={14}
          aria-hidden="true"
          className={cn("transition-opacity", selected ? "opacity-100" : "opacity-0")}
        />
      </div>,
    );
  });
  flush();

  return (
    <Portal>
      <AnimatePresence>
        {open && (items.length > 0 || empty) && (
          <div ref={floatingRef} style={floatingStyles} className="z-550 flex flex-col">
            <motion.div
              ref={listRef}
              id={id}
              role="listbox"
              aria-label={label}
              aria-labelledby={labelledBy}
              tabIndex={-1}
              initial={popIn.initial}
              animate={popIn.animate}
              exit={popIn.exit}
              transition={popIn.transition}
              style={{ transformOrigin: originFor(placement) }}
              // Keep focus on the trigger/input while clicking inside the list.
              onMouseDown={(e) => e.preventDefault()}
              className={cn(
                "min-h-0 w-full overflow-auto overscroll-contain rounded-card border border-line bg-surface p-1 font-sans text-sm text-ink shadow-popover",
                className,
              )}
            >
              {items.length ? rows : <div className="px-2.5 py-2 text-muted">{empty}</div>}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}

/** Next enabled index from `from` in direction `step`, clamped (no wrap). */
export function nextEnabled(items: ListItem[], from: number, step: number): number {
  for (let i = from + step; i >= 0 && i < items.length; i += step) if (!items[i].disabled) return i;
  return from;
}

export function firstEnabled(items: ListItem[]): number {
  return items.findIndex((item) => !item.disabled);
}

export function lastEnabled(items: ListItem[]): number {
  for (let i = items.length - 1; i >= 0; i--) if (!items[i].disabled) return i;
  return -1;
}
