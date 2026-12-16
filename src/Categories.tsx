import { AnimatePresence, motion, type Transition } from "motion/react";
import { useMemo, useState, type ReactNode } from "react";
import { toSlug, type SubjectUserState } from "./schema";
import {
  formatTag,
  type GraphModel,
  type TaxonomyTree,
} from "./engine/graphModel";
import type { StorageMode } from "./storage/api";
import { cn } from "./lib/cn";
import { Button } from "./components/ui/Button";
import { Combobox } from "./components/ui/Combobox";
import { IconButton } from "./components/ui/IconButton";
import { Select } from "./components/ui/Select";
import { Tooltip } from "./components/ui/Tooltip";
import { BadgeAlertIcon } from "./components/icons/badge-alert";
import { BookTextIcon } from "./components/icons/book-text";
import { CheckIcon } from "./components/icons/check";
import { CircleCheckIcon } from "./components/icons/circle-check";
import { PlusIcon } from "./components/icons/plus";
import { RotateCcwIcon } from "./components/icons/rotate-ccw";
import { SquarePenIcon } from "./components/icons/square-pen";
import { XIcon } from "./components/icons/x";

export type CategoryLibrary = {
  tree: TaxonomyTree;
  edits: SubjectUserState["tagEdits"];
  write: (next: SubjectUserState["tagEdits"]) => void;
  saved: boolean;
  storageMode: StorageMode;
};

export function useCategories(
  model: GraphModel,
  edits: SubjectUserState["tagEdits"],
  write: (next: SubjectUserState["tagEdits"]) => void,
  saved: boolean,
  storageMode: StorageMode,
): CategoryLibrary {
  const tree = useMemo(() => model.buildTaxonomy(edits), [model, edits]);
  return { tree, edits, write, saved, storageMode };
}

const emptyOverride = { add: [] as string[], remove: [] as string[] };

const fluid: Transition = { duration: 0.22, ease: [0.22, 1, 0.36, 1] };

// The tag list this editor sits in (rendered by Graph) applies legacy styles to
// every button inside it; these reset the parts our buttons don't set themselves.
const resetLegacy = "m-0 p-0 font-normal";

/** Smoothly expands or collapses its content (cancels the parent's 8px gap). */
function Reveal({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          key="reveal"
          initial={{ height: 0, opacity: 0, overflow: "hidden" }}
          animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
          exit={{ height: 0, opacity: 0, overflow: "hidden" }}
          transition={fluid}
          className="-mt-2"
        >
          <div className="pt-2">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function EditTags({
  conceptId,
  model,
  library,
}: {
  conceptId: string;
  model: GraphModel;
  library: CategoryLibrary;
}) {
  const [editing, edit] = useState(false);
  const [draft, type] = useState("");
  const [parent, nest] = useState("");
  const { edits, tree, write, saved, storageMode } = library;
  const t = toSlug(draft);
  const existing = tree.options.includes(t);
  const current = tree.tags[conceptId] ?? [];
  const custom = edits.terms[conceptId] ?? emptyOverride;
  const invalid = (key: string) =>
    key === conceptId || tree.ancestors(key).includes(conceptId);
  const error = !t
    ? "Enter a category"
    : current.includes(t)
      ? "Already assigned"
      : invalid(t) || (!existing && parent && invalid(parent))
        ? "Choose a broader category to avoid a cycle."
        : "";

  const suggestions = tree.suggestionIds
    .filter((k) => !current.includes(k) && !invalid(k))
    .map((k) => formatTag(k, model));
  const parentOptions = [
    { value: "", label: "Top level" },
    ...tree.suggestionIds
      .filter((k) => !invalid(k))
      .map((k) => ({ value: k, label: formatTag(k, model) })),
  ];

  function add() {
    if (error) return;
    const extraCategories = existing
      ? edits.extraCategories
      : { ...edits.extraCategories, [t]: parent ? [parent] : [] };
    write({
      extraCategories,
      terms: {
        ...edits.terms,
        [conceptId]: {
          add: [...new Set([...custom.add, t])],
          remove: custom.remove.filter((x) => x !== t),
        },
      },
    });
    type("");
    nest("");
  }

  function remove(key: string) {
    write({
      ...edits,
      terms: {
        ...edits.terms,
        [conceptId]: {
          add: custom.add.filter((x) => x !== key),
          remove: [...new Set([...custom.remove, key])],
        },
      },
    });
  }

  function restore() {
    const terms = { ...edits.terms };
    delete terms[conceptId];
    write({ ...edits, terms });
  }

  if (!editing) {
    return (
      <IconButton
        icon={current.length ? SquarePenIcon : PlusIcon}
        label={current.length ? "Edit tags" : "Add tags"}
        variant="ghost"
        iconSize={13}
        className={cn(
          resetLegacy,
          "size-6 rounded-full border border-dashed border-line bg-transparent text-muted",
          "enabled:hover:border-accent enabled:hover:bg-transparent enabled:hover:text-accent",
        )}
        onClick={() => edit(true)}
      />
    );
  }

  const storageNote = saved
    ? storageMode === "disk"
      ? "Saved locally to disk"
      : "Saved in this browser"
    : "";

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={fluid}
      className={cn(
        "flex w-full basis-full flex-col gap-2 rounded-xl border border-line p-3.5",
        "bg-[color-mix(in_srgb,var(--mint)_6%,var(--plane))] font-sans text-sm leading-[1.4] text-ink",
        // While editing, hide the read-only tag chips beside this panel: the
        // panel lists the same tags with remove buttons.
        "[*:has(>&)>button]:hidden",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold">
          Tags
          {saved && (
            <Tooltip content={storageNote}>
              <span tabIndex={0} aria-label={storageNote} className="flex text-muted">
                <CircleCheckIcon size={14} aria-hidden="true" />
              </span>
            </Tooltip>
          )}
        </span>
        <span className="flex items-center gap-1">
          <IconButton
            icon={RotateCcwIcon}
            label="Restore default tags"
            variant="ghost"
            size="sm"
            className={resetLegacy}
            disabled={!edits.terms[conceptId]}
            onClick={restore}
          />
          <IconButton
            icon={CheckIcon}
            label="Done"
            variant="ghost"
            size="sm"
            className={resetLegacy}
            onClick={() => edit(false)}
          />
        </span>
      </div>

      {!saved && (
        <p className="m-0 flex items-center gap-1.5 text-[13px] text-warning">
          <BadgeAlertIcon size={14} aria-hidden="true" className="shrink-0" />
          Storage unavailable. Changes are temporary.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Assigned tags">
        <AnimatePresence initial={false} mode="popLayout">
          {current.map((k) => (
            <motion.button
              key={k}
              type="button"
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={fluid}
              onClick={() => remove(k)}
              aria-label={"Remove " + formatTag(k, model)}
              className={cn(
                resetLegacy,
                "group flex max-w-full cursor-pointer items-center gap-1 rounded-lg bg-accent/13 py-[5px] pr-1.5 pl-[9px] text-[13px] text-accent",
                "[overflow-wrap:anywhere] transition-colors hover:bg-accent/22 hover:text-accent",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              )}
            >
              {formatTag(k, model)}
              <XIcon size={12} aria-hidden="true" className="opacity-60 transition-opacity group-hover:opacity-100" />
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="flex items-center gap-2">
          <Combobox
            autoFocus
            openOnFocus
            aria-label="Category"
            placeholder="Find or create a tag"
            value={draft}
            onChange={(text) => {
              type(text);
              nest("");
            }}
            options={suggestions}
            className="mt-0 h-9 w-full flex-1 cursor-text rounded-[7px] bg-surface"
          />
          <IconButton
            type="submit"
            icon={PlusIcon}
            label="Add tag"
            variant="solid"
            className={cn(resetLegacy, "size-9 rounded-[7px]")}
            disabled={!!error}
          />
        </div>
        <Reveal show={!!t && !existing}>
          <label className="flex flex-col gap-1 text-[13px] text-muted">
            <span>Parent for {formatTag(t, model)}</span>
            <Select
              value={parent}
              onChange={nest}
              options={parentOptions}
              className="h-9 w-full rounded-[7px] font-normal"
            />
          </label>
        </Reveal>
        <Reveal show={!!draft && !!error}>
          <p className="m-0 text-[13px] text-danger-soft" role="status">
            {error}
          </p>
        </Reveal>
      </form>
    </motion.div>
  );
}

export function Branches({
  tag,
  model,
  tree,
  visit,
  pick,
}: {
  tag: string;
  model: GraphModel;
  tree: TaxonomyTree;
  visit: (key: string) => void;
  pick: (conceptId: string) => void;
}) {
  if (tag.startsWith("@")) return null;

  const up = new Set(tree.graph.get(tag) ?? []);
  const down = new Set<string>();
  for (const k of tree.options) {
    if (
      tree.graph.get(k)?.includes(tag) &&
      model.concepts.some((c) => (tree.tags[c.id] ?? []).includes(k))
    ) {
      down.add(k);
    }
  }

  const termName = tree.terms.get(tag);

  function links(title: string, set: Set<string>) {
    return (
      set.size > 0 && (
        <div className="my-4">
          <div className="my-2 font-mono text-[13px] text-muted">{title}</div>
          <div className="flex flex-wrap gap-1.5">
            {[...set].map((k) => {
              const count = model.concepts.filter((c) => model.matchesTag(tree, c.id, k)).length;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => visit(k)}
                  className={cn(
                    "m-0 flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg bg-accent/13 px-[9px] py-[5px] text-left text-[13px] text-accent",
                    "[overflow-wrap:anywhere] transition-colors hover:bg-accent/22 hover:text-accent",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  )}
                >
                  {formatTag(k, model)}
                  <span className="rounded-full bg-accent/15 px-1.5 text-[11px] leading-[1.5] tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )
    );
  }

  return (
    <div>
      {termName && (
        <Tooltip content={`Open ${termName} as a term`} describe={false}>
          <Button
            variant="ghost"
            icon={BookTextIcon}
            aria-label={`Open ${termName} as a term`}
            className="-ml-3 text-[15px] text-accent"
            onClick={() => pick(tag)}
          >
            {termName}
          </Button>
        </Tooltip>
      )}
      {links("Broader tags", up)}
      {links("Narrower tags", down)}
    </div>
  );
}
