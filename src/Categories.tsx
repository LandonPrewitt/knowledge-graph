import { useId, useMemo, useState } from "react";
import { toSlug, type SubjectUserState } from "./schema";
import {
  formatTag,
  type GraphModel,
  type TaxonomyTree,
} from "./engine/graphModel";
import type { StorageMode } from "./storage/api";
import "./categories.css";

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
  const id = useId();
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

  if (!editing) {
    return (
      <button className="editTags" onClick={() => edit(true)}>
        {current.length ? "Edit tags" : "+ Add tags"}
      </button>
    );
  }

  return (
    <div className="tagEditor">
      <div className="row">
        <b>Edit tags</b>
        <button onClick={() => edit(false)}>Done</button>
      </div>
      <small>Choose a broader category. Changes apply only to this term.</small>
      <div className="removable">
        {current.map((k) => (
          <button
            key={k}
            onClick={() => remove(k)}
            aria-label={"Remove " + formatTag(k, model)}
          >
            {formatTag(k, model)} ×
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          autoFocus
          list={id}
          aria-label="Category"
          value={draft}
          placeholder="Find or create a tag"
          onChange={(e) => {
            type(e.target.value);
            nest("");
          }}
        />
        <datalist id={id}>
          {tree.options
            .filter((k) => !current.includes(k) && !invalid(k))
            .map((k) => (
              <option key={k} value={formatTag(k, model)} />
            ))}
        </datalist>
        {t && !existing && (
          <label>
            Parent for {formatTag(t, model)}
            <select value={parent} onChange={(e) => nest(e.target.value)}>
              <option value="">None · top level</option>
              {tree.options
                .filter((k) => !invalid(k))
                .map((k) => (
                  <option value={k} key={k}>
                    {formatTag(k, model)}
                  </option>
                ))}
            </select>
          </label>
        )}
        {draft && error && <small>{error}</small>}
        <div className="row">
          <button
            type="button"
            disabled={!edits.terms[conceptId]}
            onClick={() => {
              const terms = { ...edits.terms };
              delete terms[conceptId];
              write({ ...edits, terms });
            }}
          >
            Restore defaults
          </button>
          <button type="submit" disabled={!!error}>
            Add tag
          </button>
        </div>
      </form>
      <small>
        {saved
          ? storageMode === "disk"
            ? "Saved locally to disk."
            : "Saved in this browser."
          : "Storage unavailable. Changes are temporary."}
      </small>
    </div>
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
  const isGroup = tag.startsWith("@");
  const up = new Set<string>();
  const down = new Set<string>();

  if (isGroup) {
    const targetId = tag.slice(1);
    for (const concept of model.concepts) {
      const i = concept.groupPathIds.indexOf(targetId);
      if (i < 0) continue;
      if (i > 0) up.add("@" + concept.groupPathIds[i - 1]);
      if (i < concept.groupPathIds.length - 1)
        down.add("@" + concept.groupPathIds[i + 1]);
    }
  } else {
    for (const p of tree.graph.get(tag) ?? []) up.add(p);
    for (const k of tree.options) {
      if (
        tree.graph.get(k)?.includes(tag) &&
        model.concepts.some((c) => (tree.tags[c.id] ?? []).includes(k))
      ) {
        down.add(k);
      }
    }
  }

  const termName = !isGroup ? tree.terms.get(tag) : undefined;

  function links(title: string, set: Set<string>) {
    return (
      set.size > 0 && (
        <div className="branch">
          <small>{title}</small>
          <div>
            {[...set].map((k) => (
              <button key={k} onClick={() => visit(k)}>
                {formatTag(k, model)} ·{" "}
                {model.concepts.filter((c) => model.matchesTag(tree, c.id, k)).length}
              </button>
            ))}
          </div>
        </div>
      )
    );
  }

  return (
    <div className="branches">
      {termName && (
        <button className="jump" onClick={() => pick(tag)}>
          Open {termName} as a term →
        </button>
      )}
      {links(isGroup ? "Parent group" : "Broader tags", up)}
      {links(isGroup ? "Subgroups" : "Narrower tags", down)}
    </div>
  );
}
