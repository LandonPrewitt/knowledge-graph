/**
 * Select: custom dropdown that replaces the native <select>.
 *
 * Same value/onChange idea as a controlled <select>, but onChange receives the value
 * itself. Options can be grouped, disabled, indented (`depth`, for trees) and carry a
 * small `hint`. Keyboard: Arrow keys/Home/End/PageUp/PageDown move, Enter or Space
 * picks, Escape closes, Tab picks and moves on, typing letters jumps to a match
 * (also while closed, like a native select). The list opens in a portal under the
 * trigger, flips above it when there is no room, and animates in and out.
 * ARIA: the trigger is a select-only combobox pointing at a listbox of options.
 *
 * Give it an accessible name with `aria-label`, `aria-labelledby`, or a
 * <label htmlFor={id}>.
 *
 * @example
 *   <Select
 *     aria-label="Knowledge graph"
 *     value={activeSlug}
 *     onChange={handleSelectGraph}
 *     options={graphs.map((g) => ({ value: g.slug, label: g.title, hint: g.source === "demo" ? "Demo" : undefined }))}
 *   />
 *
 *   // Groups, disabled items, indentation
 *   <Select value={to} onChange={setTo} placeholder="Choose…" options={[
 *     { label: "Groups", options: groups.map((g) => ({ value: g.id, label: g.name, depth: g.depth })) },
 *     { label: "Concepts", options: concepts.map((c) => ({ value: c.id, label: c.name, disabled: c.id === from })) },
 *   ]} />
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";

import { cn } from "../../lib/cn";
import { ChevronDownIcon } from "../icons/chevron-down";
import { mergeRefs, textOf, useAnchored, useOutsidePress, type Placement } from "./floating";
import { firstEnabled, lastEnabled, ListboxPopup, nextEnabled, optionId, type ListItem } from "./listbox";

export interface SelectOption<T extends string = string> {
  value: T;
  label: ReactNode;
  /** Text for type-ahead when `label` is not a plain string. */
  textValue?: string;
  disabled?: boolean;
  /** Indent level for tree-like lists. */
  depth?: number;
  /** Small secondary text shown after the label. */
  hint?: ReactNode;
}

export interface SelectGroup<T extends string = string> {
  label: ReactNode;
  options: SelectOption<T>[];
}

export type SelectItems<T extends string = string> = Array<SelectOption<T> | SelectGroup<T>>;

export interface SelectProps<T extends string = string> {
  value: T | "" | null | undefined;
  onChange: (value: T) => void;
  options: SelectItems<T>;
  /** Shown when no option matches `value`. */
  placeholder?: ReactNode;
  disabled?: boolean;
  id?: string;
  /** When set, a hidden input carries the value in form submissions. */
  name?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Trigger size: "sm" 28px, "md" 32px (default), "lg" 40px tall. */
  size?: "sm" | "md" | "lg";
  placement?: Placement;
  /** Classes for the trigger button (width, etc.). */
  className?: string;
  /** Classes for the popup list. */
  listClassName?: string;
  /** Custom rendering of the chosen option inside the trigger. */
  renderValue?: (option: SelectOption<T>) => ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const isGroup = <T extends string>(item: SelectOption<T> | SelectGroup<T>): item is SelectGroup<T> =>
  "options" in item;

const triggerSizes = {
  sm: "h-7 px-2.5 text-xs rounded-md",
  md: "h-8 px-3 text-sm rounded-control",
  lg: "h-10 px-3.5 text-base rounded-card",
};

export function Select<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = "Select…",
  disabled = false,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  size = "md",
  placement = "bottom-start",
  className,
  listClassName,
  renderValue,
  ref,
}: SelectProps<T>) {
  const autoId = useId();
  const triggerId = id ?? autoId + "-trigger";
  const listId = autoId + "-list";
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const triggerEl = useRef<HTMLButtonElement | null>(null);
  const typed = useRef({ text: "", at: 0 });

  const { items, groups, originals } = useMemo(() => {
    const items: ListItem[] = [];
    const groups: ReactNode[] = [];
    const originals: SelectOption<T>[] = [];
    for (const entry of options) {
      if (isGroup(entry)) {
        const g = groups.push(entry.label) - 1;
        for (const o of entry.options) {
          items.push({ ...o, group: g });
          originals.push(o);
        }
      } else {
        items.push({ ...entry, group: -1 });
        originals.push(entry);
      }
    }
    return { items, groups, originals };
  }, [options]);

  const selectedIndex = items.findIndex((item) => item.value === value);
  const selected = selectedIndex >= 0 ? originals[selectedIndex] : undefined;

  const { refs, floatingStyles, placement: actualPlacement } = useAnchored({
    open,
    placement,
    offset: 4,
    matchWidth: true,
    fitHeight: true,
  });

  const openList = (index?: number) => {
    if (disabled) return;
    setActiveIndex(index ?? (selectedIndex >= 0 && !items[selectedIndex].disabled ? selectedIndex : firstEnabled(items)));
    setOpen(true);
  };
  const close = () => setOpen(false);
  const pick = (index: number) => {
    const item = originals[index];
    if (!item || item.disabled) return;
    if (item.value !== value) onChange(item.value);
    close();
  };

  useOutsidePress(open, [() => triggerEl.current, () => refs.floating.current], close);
  useEffect(() => {
    if (disabled) close();
  }, [disabled]);

  // Type-ahead: letters typed within 600ms form one search string.
  const typeAhead = (key: string): number => {
    const now = Date.now();
    const text = now - typed.current.at < 600 ? typed.current.text + key.toLowerCase() : key.toLowerCase();
    typed.current = { text, at: now };
    const start = open ? activeIndex : selectedIndex;
    // A repeated single letter cycles through matches; a longer string refines from the current item.
    const cycling = text.length > 1 && [...text].every((c) => c === text[0]);
    const needle = cycling ? text[0] : text;
    const from = text.length === 1 || cycling ? start + 1 : Math.max(start, 0);
    for (let n = 0; n < items.length; n++) {
      const i = (from + n) % items.length;
      if (!items[i].disabled && textOf(items[i]).toLowerCase().startsWith(needle)) return i;
    }
    return -1;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList(e.key === "ArrowUp" && selectedIndex < 0 ? lastEnabled(items) : undefined);
      } else if (printable) {
        e.preventDefault();
        const i = typeAhead(e.key);
        if (i >= 0) pick(i);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((i) => nextEnabled(items, i, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (e.altKey) pick(activeIndex);
        else setActiveIndex((i) => nextEnabled(items, i, -1));
        break;
      case "Home":
        e.preventDefault();
        setActiveIndex(firstEnabled(items));
        break;
      case "End":
        e.preventDefault();
        setActiveIndex(lastEnabled(items));
        break;
      case "PageDown":
        e.preventDefault();
        setActiveIndex((i) => nextEnabled(items, Math.min(i + 9, items.length - 1) - 1, 1));
        break;
      case "PageUp":
        e.preventDefault();
        setActiveIndex((i) => nextEnabled(items, Math.max(i - 9, 0) + 1, -1));
        break;
      case "Enter":
        e.preventDefault();
        pick(activeIndex);
        break;
      case " ":
        e.preventDefault();
        if (Date.now() - typed.current.at < 600) {
          const i = typeAhead(" ");
          if (i >= 0) setActiveIndex(i);
        } else pick(activeIndex);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case "Tab":
        pick(activeIndex);
        break;
      default:
        if (printable) {
          e.preventDefault();
          const i = typeAhead(e.key);
          if (i >= 0) setActiveIndex(i);
        }
    }
  };

  return (
    <>
      <button
        ref={mergeRefs(ref, triggerEl, refs.setReference)}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(listId, activeIndex) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        onBlur={() => open && close()}
        className={cn(
          "inline-flex min-w-0 cursor-pointer items-center justify-between gap-2 border border-line bg-surface text-left font-sans text-ink transition",
          "enabled:hover:border-[color-mix(in_srgb,var(--mint)_45%,var(--line))]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          "disabled:cursor-not-allowed disabled:opacity-45",
          open && "border-[color-mix(in_srgb,var(--mint)_45%,var(--line))]",
          triggerSizes[size],
          className,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted")}>
          {selected ? (renderValue ? renderValue(selected) : selected.label) : placeholder}
        </span>
        <ChevronDownIcon
          size={16}
          aria-hidden="true"
          className={cn("text-muted transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <ListboxPopup
        open={open}
        id={listId}
        items={items}
        groups={groups}
        activeIndex={activeIndex}
        selectedValue={value}
        floatingRef={refs.setFloating}
        floatingStyles={floatingStyles}
        placement={actualPlacement}
        onPick={pick}
        onHover={setActiveIndex}
        className={listClassName}
        label={ariaLabel}
        labelledBy={ariaLabelledBy}
      />
    </>
  );
}
