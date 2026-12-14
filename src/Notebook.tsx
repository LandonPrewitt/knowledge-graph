import { useMemo, useState } from "react";
import type { GraphEntity, GraphModel } from "./engine/graphModel";
import "./notebook.css";

export type NotebookEntry =
  | {
      kind: "qa";
      entity: GraphEntity;
      index: number;
      prompt: string;
      answer: string;
      createdAt?: string;
      timeMs: number;
    }
  | {
      kind: "note";
      entity: GraphEntity;
      index: number;
      text: string;
      createdAt?: string;
      timeMs: number;
    };

function formatDateTime(iso?: string): string {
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

export function Notebook({
  model,
  onJumpToEntity,
}: {
  model: GraphModel;
  onJumpToEntity: (entityId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "qa" | "note">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name">("newest");

  const entries = useMemo(() => {
    const all: NotebookEntry[] = [];
    for (const entity of model.entityById.values()) {
      entity.qa.forEach((item, index) => {
        const ms = item.createdAt ? Date.parse(item.createdAt) : 0;
        all.push({
          kind: "qa",
          entity,
          index,
          prompt: item.prompt,
          answer: item.answer,
          createdAt: item.createdAt,
          timeMs: Number.isNaN(ms) ? 0 : ms,
        });
      });
      entity.notes.forEach((note, index) => {
        const ms = note.createdAt ? Date.parse(note.createdAt) : 0;
        all.push({
          kind: "note",
          entity,
          index,
          text: note.text,
          createdAt: note.createdAt,
          timeMs: Number.isNaN(ms) ? 0 : ms,
        });
      });
    }
    return all;
  }, [model]);

  const counts = useMemo(() => {
    let qa = 0;
    let note = 0;
    for (const e of entries) {
      if (e.kind === "qa") qa++;
      else note++;
    }
    return { total: entries.length, qa, note };
  }, [entries]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = entries.filter((e) => {
      if (filter !== "all" && e.kind !== filter) return false;
      if (!q) return true;
      const haystack =
        e.kind === "qa"
          ? `${e.entity.name} ${e.entity.groupName} ${e.prompt} ${e.answer}`
          : `${e.entity.name} ${e.entity.groupName} ${e.text}`;
      return haystack.toLowerCase().includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "newest") {
        return b.timeMs - a.timeMs || a.entity.name.localeCompare(b.entity.name);
      }
      if (sortBy === "oldest") {
        return a.timeMs - b.timeMs || a.entity.name.localeCompare(b.entity.name);
      }
      return a.entity.name.localeCompare(b.entity.name) || b.timeMs - a.timeMs;
    });
  }, [entries, filter, query, sortBy]);

  return (
    <section className="notebook">
      <div className="notebookHead">
        <div>
          <h1>Q&amp;A + Notes</h1>
          <span>
            {counts.qa} {counts.qa === 1 ? "Q&A" : "Q&As"} · {counts.note}{" "}
            {counts.note === 1 ? "note" : "notes"} across {model.subject.title}
          </span>
        </div>
        <div className="notebookControls">
          <input
            type="search"
            className="notebookSearch"
            aria-label="Filter Q&As and notes"
            placeholder="Search questions, answers, notes, or nodes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="notebookPills" role="group" aria-label="Filter type">
            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All ({counts.total})
            </button>
            <button
              type="button"
              aria-pressed={filter === "qa"}
              onClick={() => setFilter("qa")}
            >
              Q&amp;As ({counts.qa})
            </button>
            <button
              type="button"
              aria-pressed={filter === "note"}
              onClick={() => setFilter("note")}
            >
              Notes ({counts.note})
            </button>
          </div>
          <select
            className="notebookSort"
            aria-label="Sort order"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "newest" | "oldest" | "name")
            }
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Node A → Z</option>
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="emptyState">
          <p>
            {entries.length === 0
              ? "No Q&As or notes yet in this knowledge graph."
              : "No items match your current filter."}
          </p>
        </div>
      ) : (
        <div className="notebookList">
          {visible.map((entry, idx) => (
            <div
              key={`${entry.entity.id}:${entry.kind}:${entry.index}:${idx}`}
              className="notebookCard"
              style={
                { "--card-accent": entry.entity.color } as React.CSSProperties
              }
            >
              <div className="notebookCardTop">
                <button
                  type="button"
                  className="notebookNodeBtn"
                  onClick={() => onJumpToEntity(entry.entity.id)}
                >
                  <i aria-hidden="true" />
                  <span>{entry.entity.name}</span>
                  <small>
                    {entry.entity.kind === "group"
                      ? "Group"
                      : entry.entity.groupName}
                  </small>
                </button>
                <div className="notebookMeta">
                  <span className="notebookKind">
                    {entry.kind === "qa" ? "Q&A" : "Note"}
                  </span>
                  {entry.createdAt && (
                    <time dateTime={entry.createdAt}>
                      {formatDateTime(entry.createdAt)}
                    </time>
                  )}
                </div>
              </div>
              {entry.kind === "qa" ? (
                <>
                  <h3>{entry.prompt}</h3>
                  <p>{entry.answer}</p>
                </>
              ) : (
                <p>{entry.text}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
