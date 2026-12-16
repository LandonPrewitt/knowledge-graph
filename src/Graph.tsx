import { noMoves, recordMove, restoreMove, type Moves, type Direction } from "./engine/moves";
﻿import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useMapDrag } from "./useMapDrag";
import { groupTree, pin, place, placeNewNode, settleEdit } from "./engine/spatial";
import { Branches, EditTags, useCategories } from "./Categories";
import {
  AddQaNoteForm,
  NodeEditorForm,
  GroupEditorForm,
  RelationshipEditorForm,
} from "./Editor";
import {
  formatTag,
  type GraphModel,
} from "./engine/graphModel";
import {
  addNodeToBundle,
  conceptToGroup,
  dissolveGroup,
  addQaOrNoteToBundle,
  addRelationshipToBundle,
  deleteConceptFromBundle,
  deleteRelationshipFromBundle,
  removeQaOrNoteFromBundle,
  updateConceptInBundle,
  updateGroupInBundle,
  updateRelationshipInBundle,
} from "./engine/mutations";
import { findShortestPath } from "./engine/pathfinder";
import { useJourney } from "./Journey";
import type {
  DatasetBundle,
  NoteItem,
  Point,
  Relationship,
  StudyQuestion,
  SubjectUserState,
} from "./schema";
import Split from "./Split";
import type { StorageMode } from "./storage/api";
import "./panels.css";
import "./graph.css";

const symbols = { one: "→", both: "↔", none: "—" } as const;

function neighborhood(model: GraphModel, conceptId: string) {
  const coords = new Map<string, Point>([[conceptId, { x: 0, y: 0 }]]);
  for (const sign of [-1, 1] as const) {
    const ids = model
      .related(conceptId)
      .filter((e) => (sign === 1 ? e.from === conceptId : e.to === conceptId))
      .map((e) => (sign === 1 ? e.to : e.from));
    ids.forEach((id, i) =>
      coords.set(id, { x: sign * 580, y: (i - (ids.length - 1) / 2) * 119 }),
    );
  }
  return coords;
}

function fit(
  coords: Point[],
  fallback: Point[],
  w: number,
  h: number,
  extra = 0,
) {
  const pts = coords.length ? coords : fallback;
  if (!pts.length) return { k: 1, x: w / 2, y: h / 2 };
  const xx = pts.map((p) => p.x);
  const yy = pts.map((p) => p.y);
  const x1 = Math.min(...xx);
  const x2 = Math.max(...xx);
  const y1 = Math.min(...yy);
  const y2 = Math.max(...yy);
  const k = Math.min(
    1.6,
    (w - 32) / (x2 - x1 + 324 + extra),
    (h - 36) / (y2 - y1 + 206 + extra),
  );
  return { k, x: (w - k * (x1 + x2)) / 2, y: (h - k * (y1 + y2 - 40)) / 2 };
}

function lines(name: string) {
  if (name.length <= 20) return [name];
  const at = name.lastIndexOf(" ", 18);
  return at < 0 ? [name] : [name.slice(0, at), name.slice(at + 1)];
}

export type GraphProps = {
  model: GraphModel;
  bundle: DatasetBundle;
  canEdit: boolean;
  busy: boolean;
  moves: Moves;
  onSaveBundle: (
    nextBundle: DatasetBundle,
    moves: Moves,
  ) => Promise<{ ok: boolean; errors?: string[] }>;
  userState: SubjectUserState;
  onUpdateUserState: (
    updater: (prev: SubjectUserState) => SubjectUserState,
  ) => void;
  saved: boolean;
  storageMode: StorageMode;
  autoFocus: boolean;
  onChangeAutoFocus: (enabled: boolean) => void;
  expanded: Record<string, boolean>;
  onChangeExpanded: (
    updater: (prev: Record<string, boolean>) => Record<string, boolean>,
  ) => void;
  initialSelection?: { id: string; nonce: number } | null;
  extensionLessonFor?: (
    conceptId: string,
  ) => { label: string; open: () => void } | undefined;
};

type EditorMode =
  | null
  | { kind: "add-node" }
  | { kind: "edit-concept"; conceptId: string }
  | { kind: "edit-group"; groupId: string }
  | { kind: "add-rel"; fromId?: string }
  | { kind: "edit-rel"; rel: Relationship }
  | { kind: "add-qa-note"; entityId: string; entityName: string };

export default function Graph({
  model,
  bundle,
  canEdit,
  busy,
  moves,
  onSaveBundle: persist,
  userState,
  onUpdateUserState,
  saved,
  storageMode,
  autoFocus,
  onChangeAutoFocus,
  expanded,
  onChangeExpanded,
  initialSelection,
  extensionLessonFor,
}: GraphProps) {
  const allPoints = [...model.points.values(), ...model.containers.flatMap(b => [
    { x: b.center.x - b.width / 2, y: b.center.y - b.height / 2 },
    { x: b.center.x + b.width / 2, y: b.center.y + b.height / 2 },
  ])];
  const [surface, bindSurface] = useState<HTMLDivElement | null>(null);
  const [size, resize] = useState({ w: 1200, h: 830 });
  const [cam, move] = useState({ x: 0, y: 0, k: 1 });
  const conceptPopover = useRef<HTMLDivElement>(null);
  const [chosen, choose] = useState(model.defaultConceptId);
  // Keep the displayed neighborhood independent of the inspected concept.
  const [focus, isolate] = useState("");
  const [group, setGroup] = useState(-1);
  const [query, search] = useState("");
  const [tag, setTag] = useState("");
  const [armed, arm] = useState("");
  const [hover, peek] = useState("");
  const [pathMode, setPathMode] = useState(false);
  const [pathFrom, setPathFrom] = useState("");
  const [pathTo, setPathTo] = useState("");
  const [pathDirectedOnly, setPathDirectedOnly] = useState(false);
  const [editorMode, setEditorMode] = useState<EditorMode>(null);

  const pathResult = useMemo(
    () =>
      pathMode
        ? findShortestPath(model, pathFrom, pathTo, pathDirectedOnly)
        : ({ kind: "idle" } as const),
    [model, pathMode, pathFrom, pathTo, pathDirectedOnly],
  );

  const pathNodeSet = useMemo(() => {
    const s = new Set<string>();
    if (!pathMode) return s;
    if (pathResult.kind === "found") {
      s.add(pathResult.fromId);
      s.add(pathResult.toId);
      for (const id of pathResult.nodeIds) s.add(id);
    } else if (pathResult.kind === "contained") {
      for (const id of pathResult.hierarchyIds) s.add(id);
    } else {
      if (pathFrom) s.add(pathFrom);
      if (pathTo) s.add(pathTo);
    }
    return s;
  }, [pathMode, pathResult, pathFrom, pathTo]);

  const pathEdgeIndex = useMemo(() => {
    const m = new Map<Relationship, number>();
    if (pathResult.kind === "found") {
      pathResult.steps.forEach((step, idx) => m.set(step.edge, idx + 1));
    }
    return m;
  }, [pathResult]);

  const previousView = useRef<{ cam: typeof cam; id: string } | null>(null);
  const history = useRef<ReturnType<typeof snapshot>[]>([]);
  const restoreScroll = useRef<number | null>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const [saveError, setSaveError] = useState("");
  async function onSaveBundle(next: DatasetBundle, nextMoves = moves) {
    setSaveError("");
    try {
      const result = await persist(next, nextMoves);
      if (!result.ok) setSaveError(result.errors?.join(" ") || "Could not save changes.");
      return result;
    } catch (error) {
      setSaveError(String(error));
      return { ok: false, errors: [String(error)] };
    }
  }
  const gesture = useMapDrag(model, bundle, canEdit && !busy && !pathMode && !focus && !editorMode,
    cam, move, next => onSaveBundle(next, recordMove(moves, bundle)));
  const historyEnabled = canEdit && !busy && !editorMode && !gesture.preview;
  function step(direction: Direction) {
    if (!historyEnabled || gesture.drag.current) return;
    const restored = restoreMove(moves, direction, bundle);
    if (restored) void onSaveBundle(restored.bundle, restored.moves);
  }

  useEffect(() => {
    if (!historyEnabled) return;
    function shortcut(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.altKey || !(e.ctrlKey || e.metaKey) ||
          gesture.drag.current || document.querySelector('[aria-modal="true"]')) return;
      const target = e.target;
      if (target instanceof Element && (target.closest('input,textarea,select,[role="textbox"]') ||
          (target instanceof HTMLElement && target.isContentEditable))) return;
      const key = e.key.toLowerCase();
      const direction = key === "z" ? (e.shiftKey ? "redo" : "undo")
        : key === "y" && e.ctrlKey && !e.shiftKey ? "redo" : null;
      if (!direction || !moves[direction].length) return;
      e.preventDefault();
      step(direction);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  const { preview } = gesture;
  function bounds(id: string) {
    const b = model.boundsById.get(id);
    return b && { ...b, center: gesture.position(id, b.center) };
  }

  function hasChildren(id: string) {
    return !!groupTree(model.subject.groups).get(id)?.group.subgroups?.length ||
      model.concepts.some(c => c.groupPathIds.includes(id));
  }

  function insertionPoint(parent: string): Point {
    const box = model.containers.find(b => b.id === parent);
    if (box) return { x: box.center.x, y: box.center.y + (hasChildren(parent) ? box.height / 2 + 58 : 16) };
    return {
      x: allPoints.length ? Math.max(...allPoints.map(p => p.x)) + 300 : 0,
      y: (size.h / 2 - cam.y) / cam.k,
    };
  }

  function selectEdited(id: string, isGroup: boolean, center?: Point) {
    history.current = [];
    setEditorMode(null);
    isolate("");
    setPathMode(false);
    peek("");
    choose(isGroup ? "" : id);
    arm("");
    setTag(isGroup && id ? "@" + id : "");
    if (center) move({ ...cam, x: size.w / 2 - center.x * cam.k, y: size.h / 2 - center.y * cam.k });
  }

  async function changeKind(id: string, remove = false) {
    const entity = model.entityById.get(id)!;
    const group = entity.kind === "group";
    const action = remove ? "Delete this group and its links" :
      group ? "Convert this group to a concept" : "Convert this concept to a group";
    if (!window.confirm(action + " (“" + entity.name + "”)? " + (group ?
      "Its children will move up one level." : "Its learning path step will be hidden while it is a group."))) return;
    const pinned = pin(bundle, model);
    let next = group ? dissolveGroup(pinned, id, !remove) : conceptToGroup(pinned, id);
    const b = model.boundsById.get(id)!;
    if (group && !remove && hasChildren(id))
      next = place(next, id, { x: b.center.x, y: b.center.y - b.halfH - 46 });
    if ((await onSaveBundle(settleEdit(next, model, id), noMoves)).ok) selectEdited(remove ? "" : id, !group);
  }

  const library = useCategories(
    model,
    userState.tagEdits,
    (nextTagEdits) =>
      onUpdateUserState((prev) => ({ ...prev, tagEdits: nextTagEdits })),
    saved,
    storageMode,
  );
  const { tree } = library;
  const { tags } = tree;
  const tagged = model.concepts.filter((c) => model.matchesTag(tree, c.id, tag));

  function snapshot() {
    return {
      chosen,
      tag,
      cam,
      focus,
      armed,
      group,
      previous: previousView.current,
      scroll: inspector.current?.scrollTop ?? 0,
    };
  }

  function remember() {
    if (chosen || tag) history.current.push(snapshot());
  }

  const last = history.current.at(-1);

  function back() {
    const prior = history.current.pop();
    if (!prior) return;
    restoreScroll.current = prior.scroll;
    setTag(prior.tag);
    choose(prior.chosen);
    move(prior.cam);
    isolate(prior.focus);
    arm(prior.armed);
    setGroup(prior.group);
    peek("");
    search("");
    previousView.current = prior.previous;
  }

  function section(
    id: string,
    title: string,
    content: React.ReactNode,
    count?: number,
    action?: React.ReactNode,
  ) {
    return (
      <details
        data-kind={id}
        className="fold"
        key={id}
        open={!!expanded[id]}
        onToggle={(e) => {
          const el = e.currentTarget;
          if (!el.isConnected || el.open === !!expanded[id]) return;
          const value = el.open;
          onChangeExpanded((old) => ({ ...old, [id]: value }));
        }}
      >
        <summary>
          {title}
          {count !== undefined && <small>{count}</small>}
          {action}
        </summary>
        <div>{content}</div>
      </details>
    );
  }

  function explain(key: string) {
    // Relationship labels belong to the displayed neighborhood's inspector.
    if (focus && focus !== chosen) {
      remember();
      flushSync(() => {
        setEditorMode(null);
        choose(focus);
      });
    }
    const panel = inspector.current;
    const row = document.getElementById(key) as HTMLDetailsElement | null;
    if (!panel || !row) return;
    const parent = row.closest<HTMLDetailsElement>(".fold");
    if (parent) parent.open = true;
    row.open = true;
    panel.scrollTop +=
      row.getBoundingClientRect().top - panel.getBoundingClientRect().top - 14;
  }

  const selectedGroupId = tag.startsWith("@") ? tag.slice(1) : "";
  const selectedGroup = selectedGroupId
    ? model.entityById.get(selectedGroupId)
    : undefined;
  const selected = model.conceptById.get(chosen);
  const links = selectedGroupId
    ? model.related(selectedGroupId)
    : chosen
      ? model.related(chosen)
      : [];
  const coords = focus ? neighborhood(model, focus) : model.points;

  const filterKey = `kg:${model.subject.slug}:selected-links`;
  const [onlySelected, restrict] = useState(() => {
    try {
      return localStorage.getItem(filterKey) === "true";
    } catch {
      return false;
    }
  });

  const visible = focus
    ? model.related(focus)
    : pathMode
      ? onlySelected
        ? pathResult.kind === "found"
          ? pathResult.steps.map((s) => s.edge)
          : []
        : model.relationships
      : onlySelected
        ? tag && !selectedGroupId
          ? []
          : links
        : model.relationships;
  const active = pathMode
    ? ""
    : selectedGroupId
      ? selectedGroupId
      : tag
        ? ""
        : (!armed && !focus && !onlySelected && hover) || chosen;
  const activeEntity = model.entityById.get(active || selectedGroupId || chosen);
  const accent = pathMode
    ? "var(--mint)"
    : (activeEntity?.color ?? model.groups[0]?.color ?? "#65eac1");
  const neighbors = new Set(
    (active ? model.related(active) : []).flatMap((e) => [e.from, e.to]),
  );

  const subset = (g: number) => g < 0 ? allPoints :
    model.concepts
      .filter((c) => g < 0 || c.groupIndex === g)
      .map((c) => model.points.get(c.id)!);

  const frame = (ps: Point[], pad = 0) =>
    move(fit(ps, allPoints, size.w, size.h, pad));

  function resetOverview(g = -1) {
    arm("");
    previousView.current = null;
    setTag("");
    peek("");
    if (g >= 0) {
      const anchor = model.groups[g]?.anchorConceptId;
      if (anchor) choose(anchor);
    }
    isolate("");
    setGroup(g);
    search("");
  }

  function overview(g = -1) {
    resetOverview(g);
    frame(subset(g), g < 0 ? 110 : 48);
  }

  function deselect() {
    arm("");
    choose("");
    peek("");
    setTag("");
    setGroup(-1);
    search("");
    if (autoFocus) {
      previousView.current = null;
      isolate("");
      frame(subset(-1), 110);
    }
  }

  function pick(id: string) {
    setEditorMode(null);
    if (pathMode) {
      if (!pathFrom) {
        setPathFrom(id);
      } else if (id !== pathFrom) {
        setPathTo(id);
      }
      return;
    }
    if (autoFocus && (focus || armed === id)) {
      open(id);
      return;
    }
    if (tag || id !== chosen) remember();
    setTag("");
    search("");
    peek("");
    choose(id);
    arm(id);
  }

  function togglePathMode() {
    if (pathMode) {
      setPathMode(false);
      return;
    }
    const startId = selectedGroupId || chosen || model.defaultConceptId;
    isolate("");
    setTag("");
    arm("");
    setGroup(-1);
    search("");
    setPathFrom(startId);
    setPathTo("");
    setPathMode(true);
  }

  function exploreNode(nodeId: string, focusConcept = true) {
    const entity = model.entityById.get(nodeId);
    if (entity?.kind === "group") {
      filterBy("@" + nodeId);
    } else {
      open(nodeId, focusConcept);
    }
  }

  useEffect(() => {
    if (!initialSelection) return;
    const entity = model.entityById.get(initialSelection.id);
    if (!entity) return;
    setPathMode(false);
    setEditorMode(null);
    if (entity.kind === "group") {
      setTag("@" + entity.id);
      isolate("");
      choose("");
    } else {
      setTag("");
      isolate("");
      choose(entity.id);
      arm(entity.id);
    }
  }, [initialSelection]);

  function leaveFocus() {
    const view = previousView.current;
    if (view?.id === chosen) {
      isolate("");
      move(view.cam);
      arm(chosen);
      peek("");
      previousView.current = null;
    } else if (chosen) {
      open(chosen, false);
    }
  }

  function open(id: string, local = true, record = true) {
    if (local && !focus) previousView.current = { cam, id: chosen };
    arm(local ? "" : id);
    setTag("");
    if (record && (tag || chosen !== id)) remember();
    peek("");
    choose(id);
    isolate(local ? id : "");
    setGroup(-1);
    search("");
    if (local) frame([...neighborhood(model, id).values()]);
    else {
      const p = model.points.get(id);
      if (p) {
        move({ x: size.w / 2 - p.x * 1.1, y: size.h / 2 - p.y * 1.1, k: 1.1 });
      }
    }
  }

  function zoom(f: number, px = size.w / 2, py = size.h / 2) {
    move((c) => {
      const k = Math.max(0.075, Math.min(3.5, c.k * f));
      return {
        k,
        x: px - ((px - c.x) * k) / c.k,
        y: py - ((py - c.y) * k) / c.k,
      };
    });
  }

  const priorSize = useRef<typeof size | undefined>(undefined);
  const view = useRef({ focus, autoFocus, group, tag, tree });
  view.current = { focus, autoFocus, group, tag, tree };

  useEffect(() => {
    const el = surface;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 80 || h < 80) return;
      resize({ w, h });
      const { focus, autoFocus, group, tag, tree } = view.current;
      const old = priorSize.current;
      priorSize.current = { w, h };
      if (old && !autoFocus) return;
      const ps =
        focus
          ? [...neighborhood(model, focus).values()]
          : tag
            ? model.concepts
                .filter((c) => model.matchesTag(tree, c.id, tag))
                .map((c) => model.points.get(c.id)!)
            : subset(group);
      const pad = focus ? 0 : tag ? 120 : group < 0 ? 110 : 48;
      const next = fit(ps, allPoints, w, h, pad);
      if (!old) move(next);
      else {
        const before = fit(ps, allPoints, old.w, old.h, pad);
        const factor = next.k / before.k;
        const adjust = (c: typeof cam) => ({
          x: w / 2 + (c.x - old.w / 2) * factor,
          y: h / 2 + (c.y - old.h / 2) * factor,
          k: c.k * factor,
        });
        move(adjust);
        if (previousView.current)
          previousView.current.cam = adjust(previousView.current.cam);
        for (const entry of history.current) {
          entry.cam = adjust(entry.cam);
          if (entry.previous) {
            entry.previous = {
              ...entry.previous,
              cam: adjust(entry.previous.cam),
            };
          }
        }
      }
    });
    observer.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (gesture.drag.current) return;
      const r = el.getBoundingClientRect();
      zoom(
        Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0016)),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, [surface, model]);

  const lowerQuery = query.toLowerCase();
  const matches = model.concepts
    .filter((c) =>
      (
        c.name +
        " " +
        c.aliases.join(" ") +
        " " +
        c.groupName +
        " " +
        c.definition +
        " " +
        (tags[c.id] ?? []).map((t) => formatTag(t, model)).join(" ")
      )
        .toLowerCase()
        .includes(lowerQuery),
    )
    .sort(
      (a, b) =>
        +b.name.toLowerCase().includes(lowerQuery) -
        +a.name.toLowerCase().includes(lowerQuery),
    );

  const journey = useJourney(
    model,
    tag ? "" : chosen,
    (id) => {
      open(id, true, false);
      if (inspector.current) inspector.current.scrollTop = 0;
    },
    userState.journey,
    (patch) =>
      onUpdateUserState((prev) => ({
        ...prev,
        journey: { ...prev.journey, ...patch },
      })),
    saved,
  );

  function filterBy(t: string) {
    remember();
    resetOverview();
    setTag(t);
    if (!autoFocus) return;
    if (t.startsWith("@")) {
      const box = model.boundsById.get(t.slice(1));
      if (box) {
        frame([
          { x: box.center.x - box.halfW, y: box.center.y - box.halfH },
          { x: box.center.x + box.halfW, y: box.center.y + box.halfH },
        ]);
        return;
      }
    }
    frame(
      model.concepts
        .filter((c) => model.matchesTag(tree, c.id, t))
        .map((c) => model.points.get(c.id)!),
      120,
    );
  }

  function panelTop(label: string, groupId?: string) {
    const destination =
      last &&
      (last.tag
        ? formatTag(last.tag, model)
        : model.conceptById.get(last.chosen)?.name ?? last.chosen);
    return (
      <div className="row termGroup">
        {destination && (
          <button
            className="tagBack"
            title={"Back to " + destination}
            aria-label={"Back to " + destination}
            onClick={back}
          >
            <span aria-hidden="true">←</span>
            <span>{destination}</span>
          </button>
        )}
        <small>
          {tag || !groupId ? (
            label
          ) : (
            <button
              className="groupBrowse"
              title={"Browse " + selected?.groupPathNames.join(" → ")}
              onClick={() => filterBy("@" + groupId)}
            >
              {label} ▾
            </button>
          )}
        </small>
      </div>
    );
  }

  function formatTimestamp(iso?: string): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function renderQaNotesSection(
    entityId: string,
    entityName: string,
    qaList: StudyQuestion[],
    notesList: NoteItem[],
  ) {
    const total = qaList.length + notesList.length;
    if (total === 0 && !canEdit) return null;
    return section(
      "question",
      "Q&A + Notes",
      <>
        {total === 0 && <p>No Q&amp;As or notes yet.</p>}
        {qaList.map((item, idx) => (
          <details key={`qa:${idx}`} className="relation">
            <summary>{item.prompt}</summary>
            <p>{item.answer}</p>
            <div className="qaMeta">
              {item.createdAt && <small>{formatTimestamp(item.createdAt)}</small>}
              {canEdit && (
                <button
                  type="button"
                  className="inlineEditBtn"
                  onClick={() =>
                    onSaveBundle(
                      removeQaOrNoteFromBundle(bundle, entityId, "qa", idx),
                    )
                  }
                >
                  Remove
                </button>
              )}
            </div>
          </details>
        ))}
        {notesList.map((note, idx) => (
          <div key={`note:${idx}`} className="noteItem">
            <p>{note.text}</p>
            <div className="qaMeta">
              <small>
                Note{note.createdAt ? ` · ${formatTimestamp(note.createdAt)}` : ""}
              </small>
              {canEdit && (
                <button
                  type="button"
                  className="inlineEditBtn"
                  onClick={() =>
                    onSaveBundle(
                      removeQaOrNoteFromBundle(bundle, entityId, "note", idx),
                    )
                  }
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </>,
      total,
      canEdit ? (
        <button
          type="button"
          className="foldAction"
          title="Add Q&A or note"
          aria-label="Add Q&A or note"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setEditorMode({ kind: "add-qa-note", entityId, entityName });
          }}
        >
          +
        </button>
      ) : undefined,
    );
  }

  function termPanel() {
    if (!selected) return null;
    const lesson = extensionLessonFor?.(selected.id);
    return (
      <>
        {panelTop(selected.groupName, selected.groupId)}
        <div className="row">
          <h2>{selected.name}</h2>
          {canEdit && (
            <div
              className="conceptActions"
              key={selected.id}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  conceptPopover.current?.hidePopover();
                }
              }}
            >
              <button
                type="button"
                className="inlineEditBtn"
                onClick={() =>
                  setEditorMode({ kind: "edit-concept", conceptId: selected.id })
                }
              >
                Edit
              </button>
              <button
                type="button"
                className="inlineEditBtn"
                aria-label="More concept actions"
                title="More concept actions"
                popoverTarget="concept-actions"
                disabled={busy}
              >
                &bull;&bull;&bull;
              </button>
              <div
                ref={conceptPopover}
                id="concept-actions"
                className="conceptPopover"
                popover="auto"
                onToggle={(e) => {
                  if (e.newState === "open") {
                    e.currentTarget.querySelector("button")?.focus();
                  }
                }}
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => {
                    conceptPopover.current?.hidePopover();
                    changeKind(selected.id);
                  }}
                >
                  Convert to group
                </button>
              </div>
            </div>
          )}
        </div>
        <p className="termDefinition">{selected.definition}</p>
        <div className="tagGrid" role="group" aria-label="Tags">
          {(tags[selected.id] ?? []).map((t) => (
            <button
              key={t}
              aria-pressed={tag === t}
              onClick={() => filterBy(t)}
            >
              {formatTag(t, model)}
            </button>
          ))}
          <EditTags
            key={selected.id}
            conceptId={selected.id}
            model={model}
            library={library}
          />
        </div>
        {section(
          "connections",
          "Connections",
          <>
            {links.map(({ from, label, to, explanation, direction }, i) => {
              const otherId = from === selected.id ? to : from;
              const fromName = model.entityById.get(from)?.name ?? from;
              const toName = model.entityById.get(to)?.name ?? to;
              const otherName = model.entityById.get(otherId)?.name ?? otherId;
              return (
                <details
                  key={from + ":" + to + ":" + i}
                  id={"edge-" + i}
                  className="relation"
                >
                  <summary>
                    <b>{fromName}</b>{" "}
                    <span>
                      {symbols[direction]} {label} {symbols[direction]}
                    </span>{" "}
                    <b>{toName}</b>
                  </summary>
                  <p>{explanation}</p>
                  <div className="relationActions">
                    <button
                      className="jump"
                      onClick={() => exploreNode(otherId)}
                    >
                      Explore {otherName} →
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        className="inlineEditBtn"
                        onClick={() =>
                          setEditorMode({
                            kind: "edit-rel",
                            rel: links[i],
                          })
                        }
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </details>
              );
            })}
          </>,
          links.length,
          canEdit ? (
            <button
              type="button"
              className="foldAction"
              title="Add connection"
              aria-label="Add connection"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setEditorMode({ kind: "add-rel", fromId: selected.id });
              }}
            >
              +
            </button>
          ) : undefined,
        )}
        {renderQaNotesSection(
          selected.id,
          selected.name,
          selected.qa,
          selected.notes,
        )}
        {section(
          "source",
          selected.sources.length > 1
            ? "Official resources"
            : "Official resource",
          <>
            {selected.sources.map((src, idx) =>
              src.status === "verified" ? (
                <a
                  key={idx}
                  className="resource"
                  rel="noopener noreferrer"
                  target="_blank"
                  href={src.url}
                >
                  Explore {selected.name} ↗
                  <small>
                    {src.publisher} · {src.kind}
                  </small>
                </a>
              ) : (
                <p key={idx}>
                  <small>Unresolved source: {src.note}</small>
                </p>
              ),
            )}
          </>,
        )}
        {lesson &&
          section(
            "lesson",
            "Interactive lesson",
            <button className="jump" onClick={lesson.open}>
              {lesson.label} →
            </button>,
          )}
        {journey.aside && section("check", "Chapter check", journey.aside)}
      </>
    );
  }

  const accentStyle = {
    "--group-color":
      tag.startsWith("@") && tagged.length
        ? tagged[0].color
        : (selected?.color ?? model.groups[0]?.color ?? "#65eac1"),
  } as React.CSSProperties;

  const dot = cam.k * 42;

  return (
    <div className="atlas">
      <div className="atlasHead">
        <div>
          <h1>{model.subject.title}</h1>
          <span>
            {model.concepts.length} concepts · {model.relationships.length}{" "}
            relationships
          </span>
        </div>
        <button
          className="mapBtn"
          aria-pressed={pathMode}
          title="Find the shortest chain of relationships between any two concepts"
          onClick={() => {
            setEditorMode(null);
            togglePathMode();
          }}
        >
          {pathMode ? "Close path" : "Find path"}
        </button>
        {canEdit && (
          <>
            <button
              className="mapBtn"
              aria-pressed={editorMode?.kind === "add-node"}
              onClick={() => {
                setPathMode(false);
                setEditorMode({ kind: "add-node" });
              }}
            >
              + Node
            </button>
            <button
              className="mapBtn"
              aria-pressed={editorMode?.kind === "add-rel"}
              onClick={() => {
                setPathMode(false);
                setTag("");
                setEditorMode({
                  kind: "add-rel",
                  fromId: selectedGroupId || chosen || model.defaultConceptId,
                });
              }}
            >
              + Link
            </button>
          </>
        )}
        {journey.start}
        <div className="find">
          <input
            aria-label="Search concepts"
            placeholder="Search concepts or #tags…"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches[0]) open(matches[0].id);
              if (e.key === "Escape") search("");
            }}
          />
          {query && (
            <div className="results">
              {matches.length
                ? matches.map((c) => (
                    <button key={c.id} onClick={() => open(c.id)}>
                      {c.name}
                      <small>
                        {query.startsWith("#")
                          ? (tags[c.id] ?? [])
                              .map((t) => formatTag(t, model))
                              .filter((t) => t.startsWith(lowerQuery))
                              .join(" ")
                          : c.groupName}
                      </small>
                    </button>
                  ))
                : "No match found."}
            </div>
          )}
        </div>
        <button
          className="mapBtn linkSwitch"
          role="switch"
          aria-checked={onlySelected}
          title="Show only links touching the selected term on the full map"
          onClick={() => {
            restrict(!onlySelected);
            peek("");
            try {
              localStorage.setItem(filterKey, String(!onlySelected));
            } catch {
              // ignore
            }
          }}
        >
          <i aria-hidden="true" />
          Selected links only
        </button>
        <button
          className="mapBtn linkSwitch"
          role="switch"
          aria-checked={autoFocus}
          title="Automatically pan and zoom when selecting groups, selecting a concept again, or clearing the selection"
          onClick={() => onChangeAutoFocus(!autoFocus)}
        >
          <i aria-hidden="true" />
          Auto-focus
        </button>
        <button className="mapBtn" onClick={() => overview()}>
          Fit all
        </button>
        <button
          className="mapBtn"
          disabled={!chosen && !tag}
          onClick={() =>
            tag ? deselect() : focus ? leaveFocus() : open(chosen)
          }
        >
          {tag
            ? tag.startsWith("@")
              ? "Clear group"
              : "Clear tag"
            : focus
              ? "Locate in map"
              : "Focus connections"}
        </button>
      </div>
      {journey.nav}
      {pathMode && (
        <div className="pathBar" role="region" aria-label="Shortest path explorer">
          <label>
            <small>From</small>
            <select
              value={pathFrom}
              onChange={(e) => setPathFrom(e.target.value)}
            >
              <option value="">Choose starting node…</option>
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
              {model.groups.map((grp) => (
                <optgroup key={grp.id} label={grp.name}>
                  {grp.concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="pathSwap"
            title="Swap From and To"
            aria-label="Swap From and To"
            disabled={!pathFrom && !pathTo}
            onClick={() => {
              setPathFrom(pathTo);
              setPathTo(pathFrom);
            }}
          >
            ⇄
          </button>
          <label>
            <small>To</small>
            <select
              value={pathTo}
              onChange={(e) => setPathTo(e.target.value)}
            >
              <option value="">Click a node or choose…</option>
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
              {model.groups.map((grp) => (
                <optgroup key={grp.id} label={grp.name}>
                  {grp.concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="mapBtn linkSwitch pathDir"
            role="switch"
            aria-checked={pathDirectedOnly}
            title="Only follow arrows in their forward direction"
            onClick={() => setPathDirectedOnly((d) => !d)}
          >
            <i aria-hidden="true" />
            Follow arrows only
          </button>
          <button
            type="button"
            className="mapBtn"
            onClick={() => setPathMode(false)}
          >
            Done
          </button>
        </div>
      )}
      <Split guide={journey.on || pathMode}>
        <div
          ref={bindSurface}
          className="space"
          style={{
            backgroundSize:
              Math.max(13, dot) + "px " + Math.max(13, dot) + "px",
            backgroundPosition: cam.x + "px " + cam.y + "px",
          }}
        >
          <svg
            width="100%"
            height="100%"
            role="group"
            aria-label="Interactive knowledge graph"
            onPointerDown={gesture.start}
            onPointerMove={gesture.update}
            onPointerCancel={gesture.cancel}
            onLostPointerCapture={gesture.cancel}
            onPointerUp={(e) => {
              if (gesture.finish(e)) {
                const node = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest("[data-concept],[data-cluster],[data-link]");
                if (node?.hasAttribute("data-link"))
                  explain(node.getAttribute("data-link")!);
                else if (node?.hasAttribute("data-concept"))
                  pick(node.getAttribute("data-concept")!);
                else if (node) {
                  const clusterId = node.getAttribute("data-cluster")!;
                  if (pathMode) pick(clusterId);
                  else filterBy("@" + clusterId);
                } else deselect();
              }

            }}
          >
            <defs>
              {["dim", "lit"].map((v, i) => (
                <marker
                  key={v}
                  id={v}
                  markerWidth={Math.min(26, (i ? 10 : 5.5) / cam.k)}
                  markerHeight={Math.min(26, (i ? 10 : 5.5) / cam.k)}
                  viewBox="0 0 16 16"
                  refX="15"
                  refY="8"
                  orient="auto-start-reverse"
                  markerUnits="userSpaceOnUse"
                >
                  <path
                    d="M0 0L16 8L0 16L3 8Z"
                    fill={i ? accent : "var(--muted)"}
                  />
                </marker>
              ))}
            </defs>
            <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
              {!focus &&
                model.containers.map((box) => {
                  const center = gesture.position(box.id, box.center);
                  const d = box.depth;
                  const isTop = d === 0;
                  const rx = isTop
                    ? Math.min(64, box.height * 0.12)
                    : Math.max(8, 26 - d * 5);
                  const topPad = isTop ? 62 : d === 1 ? 42 : 34;
                  const sidePad = isTop ? 24 : Math.max(12, 22 - d * 3);
                  const maxByHeight = isTop ? 36 : Math.max(15, topPad * 0.54);
                  const maxByWidth = Math.max(
                    11,
                    (box.width - sidePad * 2) /
                      Math.max(box.name.length * 0.62, 1),
                  );
                  const maxSize = Math.min(maxByHeight, maxByWidth);
                  const minSize = Math.min(
                    maxSize,
                    isTop ? 22 : Math.max(11, 17 - d * 2),
                  );
                  const zoomed =
                    (isTop ? 15 : Math.max(9.5, 12 - d * 1.1)) / cam.k;
                  const labelSize = Math.min(
                    maxSize,
                    Math.max(minSize, zoomed),
                  );
                  const labelY =
                    -box.height / 2 + (topPad + labelSize * 0.68) / 2;
                  const dashPatterns = [undefined, "10 6", "4 4", "2 4"];
                  const dash =
                    d === 0
                      ? undefined
                      : dashPatterns[1 + ((d - 1) % (dashPatterns.length - 1))];
                  const isSelectedBox =
                    selectedGroupId === box.id ||
                    (pathMode && pathNodeSet.has(box.id));
                  const isNeighborBox = neighbors.has(box.id);
                  return (
                    <g
                      key={box.id}
                      className={preview?.moving.has(box.id) ? "movingBox" : "mapBox"}
                      style={{ transform: `translate(${center.x}px, ${center.y}px)` }}
                    >
                      <rect
                        data-cluster={box.id}
                        x={-box.width / 2}
                        y={-box.height / 2}
                        width={box.width}
                        height={box.height}
                        rx={rx}
                        fill={box.color}
                        fillOpacity={
                          isSelectedBox
                            ? Math.min(0.18, 0.09 + d * 0.02)
                            : Math.min(0.13, 0.04 + d * 0.018)
                        }
                        stroke={preview?.target === box.id ? "var(--mint)" : box.color}
                        strokeOpacity={
                          preview?.target === box.id ? 1 : isSelectedBox
                            ? 0.9
                            : isNeighborBox
                              ? 0.72
                              : Math.min(0.6, 0.28 + d * 0.08)
                        }
                        strokeWidth={
                          preview?.target === box.id ? 5 / cam.k : isSelectedBox
                            ? 3.2
                            : isNeighborBox
                              ? 2.4
                              : Math.max(0.9, 2.2 - d * 0.35)
                        }
                        strokeDasharray={dash}
                      />
                      <text
                        textAnchor={isTop ? "middle" : "start"}
                        x={isTop ? 0 : -box.width / 2 + sidePad}
                        data-cluster={box.id}
                        y={labelY}
                        fill={isTop ? "var(--ink)" : box.color}
                        fillOpacity={isTop ? 0.96 : 0.88}
                        fontSize={labelSize}
                        fontWeight={isTop ? 650 : 600}
                        letterSpacing={isTop ? undefined : "0.04em"}
                      >
                        {box.name}
                      </text>
                    </g>
                  );
                })}
              {[...visible]
                .sort((a, b) => {
                  const aLit = pathMode
                    ? pathEdgeIndex.has(a)
                    : a.from === active || a.to === active;
                  const bLit = pathMode
                    ? pathEdgeIndex.has(b)
                    : b.from === active || b.to === active;
                  return Number(aLit) - Number(bLit);
                })
                .map((edge, i) => {
                  const { from, to, label: verb, direction } = edge;
                  const aBounds = focus
                    ? coords.get(from)
                      ? { center: coords.get(from)!, halfW: 111, halfH: 34 }
                      : undefined
                    : bounds(from);
                  const bBounds = focus
                    ? coords.get(to)
                      ? { center: coords.get(to)!, halfW: 111, halfH: 34 }
                      : undefined
                    : bounds(to);
                  if (!aBounds || !bBounds) return null;
                  const a = aBounds.center;
                  const b = bBounds.center;
                  const stepNum = pathEdgeIndex.get(edge);
                  const lit = pathMode
                    ? stepNum !== undefined
                    : from === active || to === active;
                  const marker = lit ? "url(#lit)" : "url(#dim)";
                  const caption = verb + " " + symbols[direction];
                  const dx = b.x - a.x;
                  const dy = b.y - a.y;
                  const tA =
                    1 /
                    Math.max(
                      Math.abs(dx) / Math.max(aBounds.halfW, 1),
                      Math.abs(dy) / Math.max(aBounds.halfH, 1),
                      0.001,
                    );
                  const tB =
                    1 /
                    Math.max(
                      Math.abs(dx) / Math.max(bBounds.halfW, 1),
                      Math.abs(dy) / Math.max(bBounds.halfH, 1),
                      0.001,
                    );
                  const x = focus ? a.x + 111 : a.x + dx * tA;
                  const y = focus ? a.y : a.y + dy * tA;
                  const u = focus ? b.x - 111 : b.x - dx * tB;
                  const v = focus ? b.y : b.y - dy * tB;
                  const mx = (x + u) / 2;
                  const my = (y + v) / 2;
                  const linkId = focus ? "edge-" + visible.indexOf(edge) : "";
                  const fromEntity = model.entityById.get(from);
                  const toEntity = model.entityById.get(to);
                  return (
                    <g key={i} pointerEvents="none">
                      <path
                        d={
                          focus
                            ? `M${x} ${y} C${mx} ${y} ${mx} ${v} ${u} ${v}`
                            : `M${x} ${y}L${u} ${v}`
                        }
                        fill="none"
                        stroke={lit ? accent : "var(--muted)"}
                        strokeWidth={
                          stepNum !== undefined ? 2.4 : lit ? 1.45 : 0.8
                        }
                        vectorEffect="non-scaling-stroke"
                        strokeDasharray={
                          direction === "none" ? "6 5" : undefined
                        }
                        opacity={
                          pathMode
                            ? lit
                              ? 0.96
                              : 0.06
                            : tag && !selectedGroupId
                              ? 0.07
                              : lit
                                ? 0.9
                                : fromEntity?.groupId === toEntity?.groupId
                                  ? 0.29
                                  : 0.13
                        }
                        markerStart={direction === "both" ? marker : undefined}
                        markerEnd={direction === "none" ? undefined : marker}
                      />
                      {stepNum !== undefined && !focus && (
                        <g transform={`translate(${mx} ${my})`}>
                          <circle
                            r={Math.min(28, Math.max(14, 12 / cam.k))}
                            fill="var(--plane)"
                            stroke="var(--mint)"
                            strokeWidth={Math.min(4, Math.max(2, 2 / cam.k))}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={Math.min(26, Math.max(13, 12 / cam.k))}
                            fontWeight="700"
                            fill="var(--mint)"
                          >
                            {stepNum}
                          </text>
                        </g>
                      )}
                      {focus && (
                        <g
                          transform={`translate(${mx} ${my})`}
                          data-link={linkId}
                          style={{ "--edge": accent } as React.CSSProperties}
                          pointerEvents="all"
                          role="button"
                          tabIndex={0}
                          aria-label={
                            "Explain " +
                            (fromEntity?.name ?? from) +
                            " " +
                            verb +
                            " " +
                            (toEntity?.name ?? to)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              explain(linkId);
                            }
                          }}
                        >
                          <rect
                            x={-caption.length * 4.1 - 9}
                            y="-14"
                            stroke={accent}
                            strokeWidth="1.5"
                            width={caption.length * 8.2 + 18}
                            height="28"
                            rx="8"
                            fill="var(--plane)"
                          />
                          <text
                            textAnchor="middle"
                            y="5"
                            fontSize="15"
                            fill="var(--ink)"
                            fontWeight="600"
                          >
                            {caption}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              {model.concepts.map((c) => {
                const point = coords.get(c.id);
                if (!point) return null;
                const p = gesture.position(c.id, point);
                if (
                  surface &&
                  (cam.x + (p.x + 111) * cam.k < 0 ||
                    cam.x + (p.x - 111) * cam.k > size.w ||
                    cam.y + (p.y + 34) * cam.k < 0 ||
                    cam.y + (p.y - 34) * cam.k > size.h)
                ) {
                  return null;
                }
                const isPathEndpoint =
                  pathMode &&
                  (c.id === pathFrom ||
                    c.id === pathTo ||
                    (pathResult.kind === "found" &&
                      (c.id === pathResult.startId ||
                        c.id === pathResult.endId)));
                const isOnPath = pathMode && pathNodeSet.has(c.id);
                const current = pathMode
                  ? isPathEndpoint
                  : tag
                    ? model.matchesTag(tree, c.id, tag)
                    : c.id === active;
                const words = lines(c.name);
                return (
                  <g
                    key={c.id}
                    className={focus || preview?.moving.has(c.id) ? undefined : "mapConcept"}
                    style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
                    onPointerEnter={() => peek(c.id)}
                    onPointerLeave={() => peek("")}
                    role="button"
                    tabIndex={0}
                    aria-label={c.name}
                    opacity={
                      pathMode
                        ? isOnPath
                          ? 1
                          : 0.18
                        : tag
                          ? current || neighbors.has(c.id)
                            ? 1
                            : 0.2
                          : !active || current || neighbors.has(c.id)
                            ? 1
                            : 0.31
                    }
                    data-concept={c.id}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pick(c.id);
                      }
                    }}
                  >
                    <title>
                      {c.name} · {c.groupName} ·{" "}
                      {(tags[c.id] ?? [])
                        .map((t) => formatTag(t, model))
                        .join(" ")}
                    </title>
                    <rect
                      x="-109"
                      y="-32"
                      width="218"
                      height="64"
                      rx="15"
                      fill="var(--plane)"
                    />
                    <rect
                      className="chip"
                      x="-109"
                      y="-32"
                      width="218"
                      height="64"
                      rx="15"
                      fill={c.color}
                      fillOpacity={current ? 0.95 : 0.13}
                      stroke={c.color}
                      strokeWidth={
                        current
                          ? 5
                          : isOnPath || neighbors.has(c.id)
                            ? 3.5
                            : 1.6
                      }
                    />
                    {words.map((w, j) => (
                      <text
                        key={j}
                        textAnchor="middle"
                        y={6 + (j - (words.length - 1) / 2) * 20}
                        fontWeight={current ? 700 : 550}
                        fontSize={w.length > 18 ? 17 : 19}
                        fill={current ? "#11191d" : "var(--ink)"}
                      >
                        {w}
                      </text>
                    ))}
                  </g>
                );
              })}
            </g>
          </svg>
          {canEdit && (
            <div className="tools moveTools" role="group" aria-label="Move history">
              <button disabled={!historyEnabled || !moves.undo.length}
                aria-label="Undo move" aria-keyshortcuts="Control+Z Meta+Z"
                title="Undo move (Ctrl or ⌘ + Z)" onClick={() => step("undo")}>↶ Undo</button>
              <button disabled={!historyEnabled || !moves.redo.length}
                aria-label="Redo move" aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
                title="Redo move (Ctrl or ⌘ + Shift + Z, or Ctrl + Y)" onClick={() => step("redo")}>↷ Redo</button>
            </div>
          )}
          <div className="tools">
            <button onClick={() => zoom(0.78)} aria-label="Zoom out">
              −
            </button>
            <button
              onClick={() =>
                pathMode && pathNodeSet.size > 0
                  ? frame(
                      [...pathNodeSet]
                        .map((id) => model.boundsById.get(id)?.center)
                        .filter((p): p is Point => !!p),
                      140,
                    )
                  : tag
                    ? frame(
                        tagged.map((c) => model.points.get(c.id)!),
                        120,
                      )
                    : focus
                      ? frame([...coords.values()])
                      : overview(group)
              }
              aria-label="Fit view"
            >
              {Math.round(cam.k * 100)}%
            </button>
            <button onClick={() => zoom(1.28)} aria-label="Zoom in">
              +
            </button>
          </div>
          {saveError && <button role="alert" className="mapError" onClick={() => setSaveError("")}>{saveError} ×</button>}
          <div className="hint">
            {preview ? "Drop into " + (preview.target ? model.groupLabel(preview.target) : "open space") : busy ? "Saving…" : pathMode
              ? hover
                ? (model.conceptById.get(hover)?.name ?? hover) +
                  " · Click to set as destination"
                : "Click any concept on the map to trace a path to it"
              : hover
                ? (model.conceptById.get(hover)?.name ?? hover) +
                  " · " +
                  (model.conceptById.get(hover)?.groupName ?? "")
                : canEdit && !focus && !editorMode ? "Drag items to move · Shift-drop to ungroup" : autoFocus ? "Click to select · Click again to focus · Scroll to zoom" : "Click to select · Scroll to zoom"}
          </div>
        </div>
        <div
          style={accentStyle}
          className="inspector variant1"
          ref={(el) => {
            inspector.current = el;
            if (el && restoreScroll.current !== null) {
              el.scrollTop = restoreScroll.current;
              restoreScroll.current = null;
            }
          }}
          key={
            editorMode
              ? `edit:${editorMode.kind}:${"conceptId" in editorMode ? editorMode.conceptId : "groupId" in editorMode ? editorMode.groupId : ""}`
              : pathMode
                ? `path:${pathFrom}:${pathTo}`
                : tag || chosen
          }
        >
          {editorMode?.kind === "add-qa-note" ? (
            <AddQaNoteForm
              entityName={editorMode.entityName}
              onCancel={() => setEditorMode(null)}
              onSave={async (item) => {
                const nextBundle = addQaOrNoteToBundle(
                  bundle,
                  editorMode.entityId,
                  item,
                );
                const res = await onSaveBundle(nextBundle);
                if (res.ok) setEditorMode(null);
                return res;
              }}
            />
          ) : editorMode?.kind === "edit-group" &&
          model.entityById.get(editorMode.groupId) ? (
            <GroupEditorForm
              group={model.entityById.get(editorMode.groupId)!}
              onCancel={() => setEditorMode(null)}
              onSave={async (draft) => {
                const nextBundle = updateGroupInBundle(
                  bundle,
                  editorMode.groupId,
                  draft,
                );
                const res = await onSaveBundle(nextBundle);
                if (res.ok) setEditorMode(null);
                return res;
              }}
            />
          ) : editorMode?.kind === "add-node" ? (
            <NodeEditorForm
              model={model}
              initialGroup={selectedGroupId}
              onCancel={() => setEditorMode(null)}
              onSave={async (draft, kind) => {
                const { bundle: next, id } = addNodeToBundle(pin(bundle, model), draft, kind);
                const parent = draft.newGroupName ? "" : draft.groupId;
                const placed = placeNewNode(next, model, id, parent, insertionPoint(parent));
                const res = await onSaveBundle(placed, noMoves);
                if (res.ok) selectEdited(id, kind === "group", placed.layout?.positions?.[id]);
                return res;
              }}
            />
          ) : editorMode?.kind === "edit-concept" ? (
            <NodeEditorForm
              model={model}
              concept={model.conceptById.get(editorMode.conceptId)}
              onCancel={() => setEditorMode(null)}
              onSave={async (draft) => {
                let nextBundle = updateConceptInBundle(
                  pin(bundle, model),
                  editorMode.conceptId,
                  draft,
                );
                const old = model.conceptById.get(editorMode.conceptId)!;
                let nextMoves = moves;
                if (draft.newGroupName || draft.groupId !== (old.subgroupId ?? old.groupId)) {
                  const point = insertionPoint(draft.newGroupName ? "" : draft.groupId);
                  nextBundle = settleEdit(place(nextBundle, old.id, point), model, old.id);
                  // Creating a destination is a structural edit. Undo only the
                  // move, leaving the new group available at the same spot.
                  if (draft.newGroupName) {
                    const newGroup = nextBundle.subject.groups.at(-1)!;
                    const before = place({ ...pin(bundle, model), subject: nextBundle.subject }, newGroup.id, point);
                    nextMoves = recordMove(noMoves, before);
                  } else nextMoves = recordMove(moves, bundle);
                }
                const res = await onSaveBundle(nextBundle, nextMoves);
                if (res.ok) setEditorMode(null);
                return res;
              }}
              onDelete={async () => {
                const nextBundle = deleteConceptFromBundle(
                  pin(bundle, model),
                  editorMode.conceptId,
                );
                const res = await onSaveBundle(settleEdit(nextBundle, model, editorMode.conceptId), noMoves);
                if (res.ok) {
                  setEditorMode(null);
                  choose(nextBundle.concepts.concepts[0]?.id ?? "");
                  isolate("");
                }
                return res;
              }}
            />
          ) : editorMode?.kind === "add-rel" ? (
            <RelationshipEditorForm
              model={model}
              initialFrom={editorMode.fromId}
              onCancel={() => setEditorMode(null)}
              onSave={async (rel) => {
                const nextBundle = addRelationshipToBundle(bundle, rel);
                const res = await onSaveBundle(nextBundle);
                if (res.ok) {
                  setEditorMode(null);
                  choose(rel.from);
                }
                return res;
              }}
            />
          ) : editorMode?.kind === "edit-rel" ? (
            <RelationshipEditorForm
              model={model}
              relationship={editorMode.rel}
              onCancel={() => setEditorMode(null)}
              onSave={async (nextRel) => {
                const nextBundle = updateRelationshipInBundle(
                  bundle,
                  editorMode.rel,
                  nextRel,
                );
                const res = await onSaveBundle(nextBundle);
                if (res.ok) setEditorMode(null);
                return res;
              }}
              onDelete={async () => {
                const nextBundle = deleteRelationshipFromBundle(
                  bundle,
                  editorMode.rel,
                );
                const res = await onSaveBundle(nextBundle);
                if (res.ok) setEditorMode(null);
                return res;
              }}
            />
          ) : pathMode ? (
            <div className="pathPanel">
              <div className="row termGroup">
                <small>
                  Path explorer
                  {pathResult.kind === "found" &&
                    ` · ${pathResult.steps.length} ${pathResult.steps.length === 1 ? "step" : "steps"}`}
                  {pathResult.kind === "contained" &&
                    ` · ${pathResult.hierarchyIds.length - 1} ${pathResult.hierarchyIds.length - 1 === 1 ? "layer" : "layers"}`}
                </small>
              </div>
              {pathResult.kind === "idle" ? (
                <>
                  <h2>Trace a connection</h2>
                  <p className="termDefinition">
                    Choose any starting and ending concept or group above, or
                    click any node or group on the map to see how two ideas or
                    regions connect across the graph.
                  </p>
                </>
              ) : pathResult.kind === "same" ? (
                <>
                  <h2>
                    {model.entityById.get(pathResult.nodeId)?.name ??
                      pathResult.nodeId}
                  </h2>
                  <p className="termDefinition">
                    Start and destination are the same node. Pick a different
                    destination to trace a connection.
                  </p>
                </>
              ) : pathResult.kind === "contained" ? (
                <>
                  <h2 className="branchName">
                    {model.entityById.get(pathResult.fromId)?.name} →{" "}
                    {model.entityById.get(pathResult.toId)?.name}
                  </h2>
                  <p className="termDefinition">
                    {pathResult.relation === "ancestor" ? (
                      <>
                        <b>{model.entityById.get(pathResult.toId)?.name}</b>{" "}
                        lives inside{" "}
                        <b>{model.entityById.get(pathResult.fromId)?.name}</b>.
                      </>
                    ) : (
                      <>
                        <b>{model.entityById.get(pathResult.fromId)?.name}</b>{" "}
                        belongs to{" "}
                        <b>{model.entityById.get(pathResult.toId)?.name}</b>.
                      </>
                    )}
                  </p>
                  <ol className="pathSteps">
                    {pathResult.hierarchyIds.slice(0, -1).map((id, idx) => {
                      const nextId = pathResult.hierarchyIds[idx + 1]!;
                      const fromName = model.entityById.get(id)?.name ?? id;
                      const toName =
                        model.entityById.get(nextId)?.name ?? nextId;
                      const verb =
                        pathResult.relation === "ancestor"
                          ? "contains"
                          : "belongs to";
                      return (
                        <li key={idx} className="pathStep">
                          <div className="pathStepHead">
                            <span className="pathStepNum">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="pathStepRel">
                              <b>{fromName}</b> <span>→ {verb} →</span>{" "}
                              <b>{toName}</b>
                            </div>
                          </div>
                          <button
                            className="jump"
                            onClick={() => {
                              setPathMode(false);
                              exploreNode(nextId, false);
                            }}
                          >
                            Open {toName} →
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : pathResult.kind === "disconnected" ? (
                <>
                  <h2 className="branchName">No connecting path</h2>
                  <p className="termDefinition">
                    There is currently no{" "}
                    {pathDirectedOnly ? "forward-only " : ""}chain of
                    relationships linking{" "}
                    <b>{model.entityById.get(pathResult.fromId)?.name}</b> and{" "}
                    <b>{model.entityById.get(pathResult.toId)?.name}</b>.
                    {pathDirectedOnly
                      ? " Try turning off “Follow arrows only” to check for shared-concept bridges."
                      : " As this graph expands with new relationships, paths bridging these regions will appear here."}
                  </p>
                  <div className="byTag">
                    <button
                      className="tagItem"
                      onClick={() => {
                        setPathMode(false);
                        exploreNode(pathResult.fromId, false);
                      }}
                    >
                      Inspect {model.entityById.get(pathResult.fromId)?.name} →
                    </button>
                    <button
                      className="tagItem"
                      onClick={() => {
                        setPathMode(false);
                        exploreNode(pathResult.toId, false);
                      }}
                    >
                      Inspect {model.entityById.get(pathResult.toId)?.name} →
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="branchName">
                    {model.entityById.get(pathFrom)?.name} →{" "}
                    {model.entityById.get(pathTo)?.name}
                  </h2>
                  {(pathResult.startId !== pathResult.fromId ||
                    pathResult.endId !== pathResult.toId) && (
                    <p className="pathNoteInline">
                      Closest bridge:{" "}
                      <b>
                        {model.entityById.get(pathResult.startId)?.name ??
                          pathResult.startId}
                      </b>
                      {pathResult.startId !== pathResult.fromId &&
                        ` (in ${model.entityById.get(pathResult.fromId)?.name ?? pathResult.fromId})`}{" "}
                      →{" "}
                      <b>
                        {model.entityById.get(pathResult.endId)?.name ??
                          pathResult.endId}
                      </b>
                      {pathResult.endId !== pathResult.toId &&
                        ` (in ${model.entityById.get(pathResult.toId)?.name ?? pathResult.toId})`}
                    </p>
                  )}
                  {!pathResult.directed && (
                    <p className="pathNoteInline">
                      Connected through shared concepts — some arrows point
                      opposite to the reading order.
                    </p>
                  )}
                  <ol className="pathSteps">
                    {pathResult.steps.map((step, idx) => {
                      const edgeFromName =
                        model.entityById.get(step.edge.from)?.name ??
                        step.edge.from;
                      const edgeToName =
                        model.entityById.get(step.edge.to)?.name ??
                        step.edge.to;
                      const destName =
                        model.entityById.get(step.toId)?.name ?? step.toId;
                      return (
                        <li key={idx} className="pathStep">
                          <div className="pathStepHead">
                            <span className="pathStepNum">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="pathStepRel">
                              <b>{edgeFromName}</b>{" "}
                              <span>
                                {symbols[step.edge.direction]} {step.edge.label}{" "}
                                {symbols[step.edge.direction]}
                              </span>{" "}
                              <b>{edgeToName}</b>
                            </div>
                          </div>
                          <p>{step.edge.explanation}</p>
                          <button
                            className="jump"
                            onClick={() => {
                              setPathMode(false);
                              exploreNode(step.toId, false);
                            }}
                          >
                            Open {destName} →
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
            </div>
          ) : !chosen && !tag ? (
            <>
              <small>Map overview</small>
              <h2>Explore a term</h2>
              <p>
                Choose a term to see its definition and links.
                {autoFocus && " Select it again to focus on its neighbors."}
              </p>
              <div className="byTag">
                {model.groups.map((grp) => (
                  <button
                    className="tagItem"
                    key={grp.id}
                    onClick={() => filterBy("@" + grp.id)}
                  >
                    {grp.name} →
                  </button>
                ))}
              </div>
            </>
          ) : tag ? (
            <>
              {panelTop(
                (selectedGroup ? "Group" : "Matching concepts") +
                  " · " +
                  tagged.length,
              )}
              <div className="row">
                <h2 className="branchName">{formatTag(tag, model)}</h2>
                {canEdit && selectedGroup && (
                  <button
                    type="button"
                    className="inlineEditBtn"
                    onClick={() =>
                      setEditorMode({
                        kind: "edit-group",
                        groupId: selectedGroup.id,
                      })
                    }
                  >
                    Edit
                  </button>
                )}
              </div>
              {canEdit && selectedGroup && (
                <div className="row">
                  <button className="inlineEditBtn" disabled={busy} onClick={() => changeKind(selectedGroup.id)}>Convert to concept</button>
                  <button className="inlineEditBtn" disabled={busy} onClick={() => changeKind(selectedGroup.id, true)}>Delete group</button>
                </div>
              )}
              {selectedGroup?.definition && (
                <p className="termDefinition">{selectedGroup.definition}</p>
              )}
              {selectedGroup &&
                ((tags[selectedGroup.id] ?? []).length > 0 || canEdit) && (
                  <div className="tagGrid" role="group" aria-label="Tags">
                    {(tags[selectedGroup.id] ?? []).map((t) => (
                      <button
                        key={t}
                        aria-pressed={tag === t}
                        onClick={() => filterBy(t)}
                      >
                        {formatTag(t, model)}
                      </button>
                    ))}
                  </div>
                )}
              <Branches
                tag={tag}
                model={model}
                tree={tree}
                visit={filterBy}
                pick={pick}
              />
              {selectedGroup && (links.length > 0 || canEdit) &&
                section(
                  "connections",
                  "Connections",
                  <>
                    {links.map(
                      ({ from, label, to, explanation, direction }, i) => {
                        const otherId = from === selectedGroup.id ? to : from;
                        const fromName =
                          model.entityById.get(from)?.name ?? from;
                        const toName = model.entityById.get(to)?.name ?? to;
                        const otherName =
                          model.entityById.get(otherId)?.name ?? otherId;
                        return (
                          <details
                            key={from + ":" + to + ":" + i}
                            id={"edge-" + i}
                            className="relation"
                          >
                            <summary>
                              <b>{fromName}</b>{" "}
                              <span>
                                {symbols[direction]} {label}{" "}
                                {symbols[direction]}
                              </span>{" "}
                              <b>{toName}</b>
                            </summary>
                            <p>{explanation}</p>
                            <div className="relationActions">
                              <button
                                className="jump"
                                onClick={() => exploreNode(otherId)}
                              >
                                Explore {otherName} →
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="inlineEditBtn"
                                  onClick={() =>
                                    setEditorMode({
                                      kind: "edit-rel",
                                      rel: links[i],
                                    })
                                  }
                                >
                                  Edit
                                </button>
                              )}
                            </div>
                          </details>
                        );
                      },
                    )}
                  </>,
                  links.length,
                  canEdit ? (
                    <button
                      type="button"
                      className="foldAction"
                      title="Add connection"
                      aria-label="Add connection"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditorMode({
                          kind: "add-rel",
                          fromId: selectedGroup.id,
                        });
                      }}
                    >
                      +
                    </button>
                  ) : undefined,
                )}
              {selectedGroup &&
                renderQaNotesSection(
                  selectedGroup.id,
                  selectedGroup.name,
                  selectedGroup.qa,
                  selectedGroup.notes,
                )}
              {selectedGroup &&
                selectedGroup.sources.length > 0 &&
                section(
                  "source",
                  selectedGroup.sources.length > 1
                    ? "Official resources"
                    : "Official resource",
                  <>
                    {selectedGroup.sources.map((src, idx) =>
                      src.status === "verified" ? (
                        <a
                          key={idx}
                          className="resource"
                          rel="noopener noreferrer"
                          target="_blank"
                          href={src.url}
                        >
                          Explore {selectedGroup.name} ↗
                          <small>
                            {src.publisher} · {src.kind}
                          </small>
                        </a>
                      ) : (
                        <p key={idx}>
                          <small>Unresolved source: {src.note}</small>
                        </p>
                      ),
                    )}
                  </>,
                )}
              {selectedGroup ? (
                section(
                  "concepts",
                  "Concepts",
                  !tagged.length ? (
                    <p>No terms currently in this group.</p>
                  ) : (
                    <div className="byTag">
                      {tagged.map((c) => (
                        <button
                          key={c.id}
                          className="tagItem"
                          onClick={() => pick(c.id)}
                        >
                          {c.name} →
                        </button>
                      ))}
                    </div>
                  ),
                  tagged.length,
                )
              ) : (
                <>
                  {!tagged.length && <p>No terms currently carry this tag.</p>}
                  <div className="byTag">
                    {tagged.map((c) => (
                      <button
                        key={c.id}
                        className="tagItem"
                        onClick={() => pick(c.id)}
                      >
                        {c.name} →<small>{c.groupName}</small>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <>{termPanel()}</>
          )}
        </div>
      </Split>
      <div className="legend">
        {model.groups.map((grp, i) => (
          <button
            key={grp.id}
            aria-pressed={group === i || tag === "@" + grp.id}
            onClick={() => filterBy("@" + grp.id)}
          >
            <i style={{ background: grp.color }} />
            {grp.name} <small>{grp.concepts.length}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
