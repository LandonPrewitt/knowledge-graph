import { useState } from "react";
import type { ConceptView, GraphEntity, GraphModel } from "./engine/graphModel";
import type { ConceptDraft, GroupDraft } from "./engine/mutations";
import { toSlug, type Direction, type Relationship, type Source } from "./schema";
import type { CreateGraphInput } from "./storage/api";
import "./editor.css";

const SOURCE_KINDS = [
  "documentation",
  "glossary",
  "paper",
  "standard",
  "textbook",
  "institution",
  "reference",
] as const;

type EditorAction = () => Promise<{ ok: boolean; errors?: string[] } | undefined>;

function NodeEditorActions({
  disabled,
  onConvert,
  onDeleteGroup,
  setErrors,
}: {
  disabled: boolean;
  onConvert: EditorAction;
  onDeleteGroup?: EditorAction;
  setErrors: (errors: string[]) => void;
}) {
  async function run(action: EditorAction) {
    if (disabled) return;
    try {
      const result = await action();
      if (result && !result.ok) setErrors(result.errors ?? ["Could not update node."]);
    } catch (error) {
      setErrors([String(error)]);
    }
  }

  return (
    <div className="nodeEditorActions">
      <button
        type="button"
        className="inlineEditBtn"
        disabled={disabled}
        onClick={() => run(onConvert)}
      >
        {onDeleteGroup ? "Convert to concept" : "Convert to group"}
      </button>
      {onDeleteGroup && (
        <button
          type="button"
          className="dangerBtn subtle"
          disabled={disabled}
          onClick={() => run(onDeleteGroup)}
        >
          Delete group
        </button>
      )}
    </div>
  );
}

export function NodeEditorForm({
  busy,
  canEdit,
  onConvert,
  model,
  concept,
  initialGroup,
  onSave,
  onDelete,
  onCancel,
}: {
  busy: boolean;
  canEdit: boolean;
  onConvert?: EditorAction;
  model: GraphModel;
  concept?: ConceptView;
  initialGroup?: string;
  onSave: (draft: ConceptDraft, kind: "concept" | "group") => Promise<{ ok: boolean; errors?: string[] }>;
  onDelete?: () => Promise<{ ok: boolean; errors?: string[] }>;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<"concept" | "group">("concept");
  const isGroup = kind === "group";
  const firstSource = concept?.sources[0];
  const [name, setName] = useState(concept?.name ?? "");
  const [groupId, setGroupId] = useState(
    concept?.subgroupId ?? concept?.groupId ?? initialGroup ?? "",
  );
  const [newGroupName, setNewGroupName] = useState("");
  const [definition, setDefinition] = useState(concept?.definition ?? "");
  const [parentTags, setParentTags] = useState(
    concept ? concept.parentTags.join(", ") : "",
  );
  const [aliases, setAliases] = useState(
    concept ? concept.aliases.join(", ") : "",
  );
  const [questionPrompt, setQuestionPrompt] = useState(
    concept?.studyQuestion?.prompt ?? "",
  );
  const [questionAnswer, setQuestionAnswer] = useState(
    concept?.studyQuestion?.answer ?? "",
  );
  const [sourceStatus, setSourceStatus] = useState<"verified" | "unresolved">(
    firstSource?.status ?? "verified",
  );
  const [sourceUrl, setSourceUrl] = useState(
    firstSource?.status === "verified" ? firstSource.url : "",
  );
  const [sourcePublisher, setSourcePublisher] = useState(
    firstSource?.status === "verified" ? firstSource.publisher : "",
  );
  const [sourceKind, setSourceKind] = useState<(typeof SOURCE_KINDS)[number]>(
    firstSource?.status === "verified" ? firstSource.kind : "documentation",
  );
  const [sourceNote, setSourceNote] = useState(
    firstSource?.status === "unresolved"
      ? firstSource.note
      : "Authoritative source pending review.",
  );

  const needsSource = !isGroup || !!sourceUrl.trim() || !!sourcePublisher.trim();
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const disabled = saving || busy || !canEdit;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;
    setErrors([]);

    if (!name.trim() || (groupId === "__new__" && !newGroupName.trim())) {
      setErrors(["Enter a name for each new node."]);
      return;
    }
    const source: Source =
      sourceStatus === "verified"
        ? {
            status: "verified",
            title: `${name.trim() || "Concept"} — ${sourcePublisher.trim() || "Reference"}`,
            publisher: sourcePublisher.trim(),
            kind: sourceKind,
            url: sourceUrl.trim(),
          }
        : {
            status: "unresolved",
            note: sourceNote.trim() || "Authoritative source pending review.",
          };

    const extraSources = concept ? concept.sources.slice(1) : [];
    const draft: ConceptDraft = {
      name,
      aliases: aliases
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      groupId: groupId === "__new__" ? "" : groupId,
      newGroupName: groupId === "__new__" ? newGroupName : undefined,
      definition,
      studyQuestion:
        questionPrompt.trim() && questionAnswer.trim()
          ? { prompt: questionPrompt, answer: questionAnswer }
          : undefined,
      sources: needsSource || sourceStatus === "unresolved" ? [source, ...extraSources] : [],
      parentTags: parentTags
        .split(/[,\s]+/)
        .map((s) => s.replace(/^#/, "").trim())
        .filter(Boolean),
    };

    setSaving(true);
    const res = await onSave(draft, kind);
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors ?? [`Could not save ${kind}.`]);
    }
  }

  async function handleDelete() {
    if (disabled || !onDelete) return;
    setSaving(true);
    const res = await onDelete();
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors ?? ["Could not delete concept."]);
    }
  }

  const details = (
    <>
      <label>
        <span>Definition (min 20 characters)</span>
        <textarea
          required={!isGroup}
          minLength={20}
          rows={4}
          value={definition}
          onChange={(e) => setDefinition(e.target.value)}
          placeholder="Explain what kind of thing this is and what distinguishes it, from first principles…"
        />
      </label>

      <label>
        <span>Direct parent tags (comma or space separated)</span>
        <input
          value={parentTags}
          onChange={(e) => setParentTags(e.target.value)}
          placeholder="e.g. neural-network-components"
        />
      </label>

      <label>
        <span>Aliases (optional, comma separated)</span>
        <input
          value={aliases}
          onChange={(e) => setAliases(e.target.value)}
          placeholder="e.g. Multi-head attention"
        />
      </label>

      <fieldset className="editorGroup">
        <legend>Authoritative source {isGroup ? "(optional)" : "(D04)"}</legend>
        <div className="editorRadioRow">
          <button
            type="button"
            aria-pressed={sourceStatus === "verified"}
            onClick={() => setSourceStatus("verified")}
          >
            Verified URL
          </button>
          <button
            type="button"
            aria-pressed={sourceStatus === "unresolved"}
            onClick={() => setSourceStatus("unresolved")}
          >
            Flag unresolved
          </button>
        </div>
        {sourceStatus === "verified" ? (
          <>
            <label>
              <span>URL</span>
              <input
                type="url"
                required={needsSource}
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://…"
              />
            </label>
            <div className="editorTwoCol">
              <label>
                <span>Publisher</span>
                <input
                  required={needsSource}
                  value={sourcePublisher}
                  onChange={(e) => setSourcePublisher(e.target.value)}
                  placeholder="e.g. arXiv, PyTorch"
                />
              </label>
              <label>
                <span>Kind</span>
                <select
                  value={sourceKind}
                  onChange={(e) =>
                    setSourceKind(
                      e.target.value as (typeof SOURCE_KINDS)[number],
                    )
                  }
                >
                  {SOURCE_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        ) : (
          <label>
            <span>Why unresolved?</span>
            <input
              required
              value={sourceNote}
              onChange={(e) => setSourceNote(e.target.value)}
              placeholder="No single official standard yet…"
            />
          </label>
        )}
      </fieldset>

      <fieldset className="editorGroup">
        <legend>Study question (optional)</legend>
        <label>
          <span>Question</span>
          <input
            value={questionPrompt}
            onChange={(e) => setQuestionPrompt(e.target.value)}
            placeholder="A short question that tests intuition…"
          />
        </label>
        <label>
          <span>Answer</span>
          <textarea
            rows={2}
            value={questionAnswer}
            onChange={(e) => setQuestionAnswer(e.target.value)}
            placeholder="Concise explanation…"
          />
        </label>
      </fieldset>
    </>
  );

  return (
    <form className="editorForm" onSubmit={handleSubmit} inert={busy || saving}>
      <div className="row termGroup">
        <small>{concept ? "Edit concept" : "New node"}</small>
        <button type="button" className="editorCancel" onClick={onCancel}>
          Cancel
        </button>
      </div>

      {concept && canEdit && onConvert && (
        <NodeEditorActions
          disabled={disabled}
          onConvert={onConvert}
          setErrors={setErrors}
        />
      )}

      {!concept && (
        <fieldset className="nodeType" disabled={saving}>
          <legend className="srOnly">Node type</legend>
          {(["concept", "group"] as const).map(value => (
            <label key={value}>
              <input
                type="radio"
                name="node-type"
                value={value}
                checked={kind === value}
                onChange={() => {
                  setKind(value);
                  setErrors([]);
                }}
              />
              <span>{value === "concept" ? "Concept" : "Group"}</span>
            </label>
          ))}
        </fieldset>
      )}

      <label>
        <span>Name</span>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isGroup ? "e.g. Model architecture" : "e.g. Attention head"}
        />
      </label>

      <label>
        <span>Parent group</span>
        <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">{isGroup ? "Top level" : "Ungrouped"}</option>
          {model.containers.map((g) => (
            <option key={g.id} value={g.id}>
              {"— ".repeat(g.depth)}{g.name}
            </option>
          ))}
          <option value="__new__">+ New parent group…</option>
        </select>
      </label>

      {groupId === "__new__" && (
        <label>
          <span>New parent group name</span>
          <input
            required
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="e.g. Harmony & chords"
          />
        </label>
      )}

      {isGroup ? (
        <details className="nodeDetails">
          <summary>Optional details</summary>
          <div>{details}</div>
        </details>
      ) : details}

      {errors.length > 0 && (
        <ul className="editorErrors" role="alert">
          {errors.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      <div className="editorActions">
        <button type="submit" className="begin" disabled={disabled}>
          {saving ? "Saving…" : concept ? "Save changes" : isGroup ? "Create group" : "Create concept"}
        </button>
        {concept && canEdit && onDelete && (
          confirmDelete ? (
            <div className="editorConfirm">
              <button
                type="button"
                className="dangerBtn"
                disabled={saving}
                onClick={handleDelete}
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
              >
                Keep
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="dangerBtn subtle"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          )
        )}
      </div>
    </form>
  );
}

export function RelationshipEditorForm({
  model,
  initialFrom,
  relationship,
  onSave,
  onDelete,
  onCancel,
}: {
  model: GraphModel;
  initialFrom?: string;
  relationship?: Relationship;
  onSave: (rel: Relationship) => Promise<{ ok: boolean; errors?: string[] }>;
  onDelete?: () => Promise<{ ok: boolean; errors?: string[] }>;
  onCancel: () => void;
}) {
  const [from, setFrom] = useState(
    relationship?.from ?? initialFrom ?? model.concepts[0]?.id ?? "",
  );
  const [to, setTo] = useState(
    relationship?.to ??
      model.concepts.find((c) => c.id !== (relationship?.from ?? initialFrom))
        ?.id ??
      "",
  );
  const [direction, setDirection] = useState<Direction>(
    relationship?.direction ?? "one",
  );
  const [label, setLabel] = useState(relationship?.label ?? "");
  const [explanation, setExplanation] = useState(
    relationship?.explanation ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    if (from === to) {
      setErrors(["Source and target must be different concepts."]);
      return;
    }
    setSaving(true);
    const res = await onSave({
      id: relationship?.id,
      from,
      to,
      direction,
      label,
      explanation,
    });
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors ?? ["Could not save relationship."]);
    }
  }

  async function handleDelete() {
    if (!onDelete) return;
    setSaving(true);
    const res = await onDelete();
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors ?? ["Could not delete relationship."]);
    }
  }

  return (
    <form className="editorForm" onSubmit={handleSubmit}>
      <div className="row termGroup">
        <small>{relationship ? "Edit relationship" : "New relationship"}</small>
        <button type="button" className="editorCancel" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <label>
        <span>From</span>
        <select value={from} onChange={(e) => setFrom(e.target.value)}>
          <optgroup label="Groups & subgroups">
            {model.containers.map((box) => (
              <option key={box.id} value={box.id}>
                {"— ".repeat(box.depth)}
                {box.name}
              </option>
            ))}
          </optgroup>
          {model.concepts.filter(c => !c.groupId).map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              {model.groups.map((g) => (
            <optgroup key={g.id} label={g.name}>
              {g.concepts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <div className="editorTwoCol">
        <label>
          <span>Direction</span>
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as Direction)}
          >
            <option value="one">→ One way</option>
            <option value="both">↔ Two ways</option>
            <option value="none">— Association</option>
          </select>
        </label>
        <label>
          <span>Label (verb)</span>
          <input
            required
            maxLength={48}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. produces, requires"
          />
        </label>
      </div>

      <label>
        <span>To</span>
        <select value={to} onChange={(e) => setTo(e.target.value)}>
          <optgroup label="Groups & subgroups">
            {model.containers.map((box) => (
              <option key={box.id} value={box.id}>
                {"— ".repeat(box.depth)}
                {box.name}
              </option>
            ))}
          </optgroup>
          {model.concepts.filter(c => !c.groupId).map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              {model.groups.map((g) => (
            <optgroup key={g.id} label={g.name}>
              {g.concepts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <label>
        <span>Explanation (min 20 characters)</span>
        <textarea
          required
          minLength={20}
          rows={4}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Explain how or why these two concepts connect without merely restating the label…"
        />
      </label>

      {errors.length > 0 && (
        <ul className="editorErrors" role="alert">
          {errors.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      <div className="editorActions">
        <button type="submit" className="begin" disabled={saving}>
          {saving
            ? "Saving…"
            : relationship
              ? "Save relationship"
              : "Add relationship"}
        </button>
        {relationship && onDelete && (
          <button
            type="button"
            className="dangerBtn subtle"
            disabled={saving}
            onClick={handleDelete}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

export function NewGraphModal({
  onCreate,
  onClose,
}: {
  onCreate: (input: CreateGraphInput) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [scope, setScope] = useState("");
  const [firstGroupName, setFirstGroupName] = useState("Core concepts");
  const [firstConceptName, setFirstConceptName] = useState("");
  const [firstConceptDefinition, setFirstConceptDefinition] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const previewSlug = toSlug(customSlug || title) || "my-graph";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onCreate({
        title,
        slug: customSlug.trim() || undefined,
        scope: scope.trim() || undefined,
        firstGroupName: firstGroupName.trim() || undefined,
        firstConceptName: firstConceptName.trim() || undefined,
        firstConceptDefinition: firstConceptDefinition.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  }

  return (
    <div
      className="modalBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-graph-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modalCard">
        <form className="editorForm" onSubmit={handleSubmit}>
          <div className="row termGroup">
            <small id="new-graph-title">New local knowledge graph</small>
            <button
              type="button"
              className="editorCancel"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </button>
          </div>

          <label>
            <span>Subject title</span>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Music Theory, Distributed Systems, Stoic Philosophy"
            />
          </label>

          <div className="editorTwoCol">
            <label>
              <span>Folder slug (optional)</span>
              <input
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value)}
                placeholder={previewSlug}
              />
            </label>
            <label>
              <span>First group</span>
              <input
                value={firstGroupName}
                onChange={(e) => setFirstGroupName(e.target.value)}
                placeholder="Core concepts"
              />
            </label>
          </div>

          <label>
            <span>Scope (optional)</span>
            <input
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder="What this graph covers and who it is for…"
            />
          </label>

          <fieldset className="editorGroup">
            <legend>Starter concept (optional)</legend>
            <label>
              <span>Concept name</span>
              <input
                value={firstConceptName}
                onChange={(e) => setFirstConceptName(e.target.value)}
                placeholder={title.trim() || "Defaults to subject title"}
              />
            </label>
            <label>
              <span>Definition (min 20 chars if provided)</span>
              <textarea
                rows={3}
                value={firstConceptDefinition}
                onChange={(e) => setFirstConceptDefinition(e.target.value)}
                placeholder="Optional starting definition — you can edit or expand it anytime…"
              />
            </label>
          </fieldset>

          <small className="modalHint">
            Saved locally to <code>~/.knowledge-graph/graphs/{previewSlug}/</code>{" "}
            with automatic grouped layout.
          </small>

          {error && (
            <ul className="editorErrors" role="alert">
              <li>{error}</li>
            </ul>
          )}

          <div className="editorActions">
            <button type="submit" className="begin" disabled={saving || !title.trim()}>
              {saving ? "Creating…" : "Create graph"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function GroupEditorForm({
  group,
  busy,
  canEdit,
  onConvert,
  onDelete,
  onSave,
  onCancel,
}: {
  group: GraphEntity;
  busy: boolean;
  canEdit: boolean;
  onConvert: EditorAction;
  onDelete: EditorAction;
  onSave: (draft: GroupDraft) => Promise<{ ok: boolean; errors?: string[] }>;
  onCancel: () => void;
}) {
  const firstSource = group.sources[0];
  const [name, setName] = useState(group.name);
  const [definition, setDefinition] = useState(group.definition ?? "");
  const [parentTags, setParentTags] = useState(group.parentTags.join(", "));
  const [aliases, setAliases] = useState(group.aliases.join(", "));
  const [questionPrompt, setQuestionPrompt] = useState(
    group.studyQuestion?.prompt ?? "",
  );
  const [questionAnswer, setQuestionAnswer] = useState(
    group.studyQuestion?.answer ?? "",
  );
  const [hasSource, setHasSource] = useState(group.sources.length > 0);
  const [sourceStatus, setSourceStatus] = useState<"verified" | "unresolved">(
    firstSource?.status ?? "verified",
  );
  const [sourceUrl, setSourceUrl] = useState(
    firstSource?.status === "verified" ? firstSource.url : "",
  );
  const [sourcePublisher, setSourcePublisher] = useState(
    firstSource?.status === "verified" ? firstSource.publisher : "",
  );
  const [sourceKind, setSourceKind] = useState<(typeof SOURCE_KINDS)[number]>(
    firstSource?.status === "verified" ? firstSource.kind : "documentation",
  );
  const [sourceNote, setSourceNote] = useState(
    firstSource?.status === "unresolved"
      ? firstSource.note
      : "Authoritative source pending review.",
  );

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const disabled = busy || saving || !canEdit;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;
    setErrors([]);
    const sources: Source[] = hasSource
      ? [
          sourceStatus === "verified"
            ? {
                status: "verified",
                title: `${name.trim() || group.name} — ${sourcePublisher.trim() || "Reference"}`,
                publisher: sourcePublisher.trim(),
                kind: sourceKind,
                url: sourceUrl.trim(),
              }
            : {
                status: "unresolved",
                note: sourceNote.trim() || "Authoritative source pending review.",
              },
          ...group.sources.slice(1),
        ]
      : [];

    setSaving(true);
    const res = await onSave({
      name,
      aliases: aliases
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      definition: definition.trim() || undefined,
      studyQuestion:
        questionPrompt.trim() && questionAnswer.trim()
          ? { prompt: questionPrompt, answer: questionAnswer }
          : undefined,
      sources,
      parentTags: parentTags
        .split(/[,\s]+/)
        .map((s) => s.replace(/^#/, "").trim())
        .filter(Boolean),
    });
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors ?? ["Could not save group."]);
    }
  }

  return (
    <form className="editorForm" onSubmit={handleSubmit} inert={busy || saving}>
      <div className="row termGroup">
        <small>Edit group</small>
        <button type="button" className="editorCancel" onClick={onCancel}>
          Cancel
        </button>
      </div>

      {canEdit && (
        <NodeEditorActions
          disabled={disabled}
          onConvert={onConvert}
          onDeleteGroup={onDelete}
          setErrors={setErrors}
        />
      )}

      <label>
        <span>Group name</span>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      <label>
        <span>Definition / description (min 20 chars if provided)</span>
        <textarea
          rows={4}
          value={definition}
          onChange={(e) => setDefinition(e.target.value)}
          placeholder="Describe what this group represents and how its concepts fit together…"
        />
      </label>

      <label>
        <span>Direct parent tags (optional, comma or space separated)</span>
        <input
          value={parentTags}
          onChange={(e) => setParentTags(e.target.value)}
          placeholder="e.g. machine-learning"
        />
      </label>

      <label>
        <span>Aliases (optional, comma separated)</span>
        <input value={aliases} onChange={(e) => setAliases(e.target.value)} />
      </label>

      <fieldset className="editorGroup">
        <legend>Authoritative source (optional)</legend>
        <div className="editorRadioRow">
          <button
            type="button"
            aria-pressed={!hasSource}
            onClick={() => setHasSource(false)}
          >
            None
          </button>
          <button
            type="button"
            aria-pressed={hasSource && sourceStatus === "verified"}
            onClick={() => {
              setHasSource(true);
              setSourceStatus("verified");
            }}
          >
            Verified URL
          </button>
          <button
            type="button"
            aria-pressed={hasSource && sourceStatus === "unresolved"}
            onClick={() => {
              setHasSource(true);
              setSourceStatus("unresolved");
            }}
          >
            Unresolved
          </button>
        </div>
        {hasSource &&
          (sourceStatus === "verified" ? (
            <>
              <label>
                <span>URL</span>
                <input
                  type="url"
                  required
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://…"
                />
              </label>
              <div className="editorTwoCol">
                <label>
                  <span>Publisher</span>
                  <input
                    required
                    value={sourcePublisher}
                    onChange={(e) => setSourcePublisher(e.target.value)}
                  />
                </label>
                <label>
                  <span>Kind</span>
                  <select
                    value={sourceKind}
                    onChange={(e) =>
                      setSourceKind(
                        e.target.value as (typeof SOURCE_KINDS)[number],
                      )
                    }
                  >
                    {SOURCE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          ) : (
            <label>
              <span>Note</span>
              <input
                required
                value={sourceNote}
                onChange={(e) => setSourceNote(e.target.value)}
              />
            </label>
          ))}
      </fieldset>

      <fieldset className="editorGroup">
        <legend>Study question (optional)</legend>
        <label>
          <span>Question</span>
          <input
            value={questionPrompt}
            onChange={(e) => setQuestionPrompt(e.target.value)}
          />
        </label>
        <label>
          <span>Answer</span>
          <textarea
            rows={2}
            value={questionAnswer}
            onChange={(e) => setQuestionAnswer(e.target.value)}
          />
        </label>
      </fieldset>

      {errors.length > 0 && (
        <ul className="editorErrors" role="alert">
          {errors.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      <div className="editorActions">
        <button type="submit" className="begin" disabled={disabled}>
          {saving ? "Saving…" : "Save group"}
        </button>
      </div>
    </form>
  );
}

export function AddQaNoteForm({
  entityName,
  onSave,
  onCancel,
}: {
  entityName: string;
  onSave: (
    item:
      | { kind: "qa"; prompt: string; answer: string }
      | { kind: "note"; text: string },
  ) => Promise<{ ok: boolean; errors?: string[] }>;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<"qa" | "note">("qa");
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [noteText, setNoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    setSaving(true);
    const res = await onSave(
      kind === "qa"
        ? { kind: "qa", prompt, answer }
        : { kind: "note", text: noteText },
    );
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors ?? ["Could not save entry."]);
    }
  }

  return (
    <form className="editorForm" onSubmit={handleSubmit}>
      <div className="row termGroup">
        <small>Add Q&amp;A or Note · {entityName}</small>
        <button type="button" className="editorCancel" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className="editorRadioRow">
        <button
          type="button"
          aria-pressed={kind === "qa"}
          onClick={() => setKind("qa")}
        >
          Question &amp; Answer
        </button>
        <button
          type="button"
          aria-pressed={kind === "note"}
          onClick={() => setKind("note")}
        >
          Note
        </button>
      </div>

      {kind === "qa" ? (
        <>
          <label>
            <span>Question</span>
            <input
              autoFocus
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Does the entire model still need to be loaded in memory?"
            />
          </label>
          <label>
            <span>Answer</span>
            <textarea
              required
              rows={5}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Clear, first-principles answer…"
            />
          </label>
        </>
      ) : (
        <label>
          <span>Note</span>
          <textarea
            autoFocus
            required
            rows={5}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write a key takeaway, analogy, or reminder in your own words…"
          />
        </label>
      )}

      {errors.length > 0 && (
        <ul className="editorErrors" role="alert">
          {errors.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      <div className="editorActions">
        <button type="submit" className="begin" disabled={saving}>
          {saving ? "Saving…" : kind === "qa" ? "Add Q&A" : "Add note"}
        </button>
      </div>
    </form>
  );
}
