import { noMoves, type Moves } from "./engine/moves";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NewGraphModal } from "./Editor";
import { buildGraphModelWithLayout, type GraphModel } from "./engine/graphModel";
import { getExtension } from "./extensions/registry";
import Graph from "./Graph";
import { Notebook } from "./Notebook";
import type { DatasetBundle, Preferences, SubjectUserState } from "./schema";
import {
  cloneGraphToLocal,
  createLocalGraph,
  defaultPreferences,
  defaultSubjectState,
  listGraphs,
  loadGraphBundle,
  loadPreferences,
  loadSubjectState,
  saveGraphBundle,
  savePreferences,
  saveSubjectState,
  type CreateGraphInput,
  type GraphSummary,
  type StorageMode,
} from "./storage/api";
import "./lab.css";

type LoadedGraphState = {
  moves: Moves;
  slug: string;
  source: "demo" | "local";
  bundle: DatasetBundle;
  model: GraphModel;
  userState: SubjectUserState;
};

export default function App() {
  const [graphs, setGraphs] = useState<GraphSummary[]>([]);
  const [storageMode, setStorageMode] = useState<StorageMode>("disk");
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [prefsReady, setPrefsReady] = useState(false);
  const [activeSlug, setActiveSlug] = useState<string>("");
  const [loaded, setLoaded] = useState<LoadedGraphState | null>(null);
  const [activeTab, setActiveTab] = useState<string>("map");
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(true);
  const [cloning, setCloning] = useState(false);
  const [creatingGraph, setCreatingGraph] = useState(false);
  const [pendingJump, setPendingJump] = useState<{
    id: string;
    nonce: number;
  } | null>(null);

  const refreshLibrary = useCallback(async (preferredSlug?: string) => {
    const [listing, loadedPrefs] = await Promise.all([
      listGraphs(),
      loadPreferences(),
    ]);
    setGraphs(listing.graphs);
    setStorageMode(listing.storageMode);
    setPrefs(loadedPrefs);
    setPrefsReady(true);

    const targetSlug =
      preferredSlug ||
      (loadedPrefs.activeGraphSlug &&
      listing.graphs.some((g) => g.slug === loadedPrefs.activeGraphSlug)
        ? loadedPrefs.activeGraphSlug
        : listing.graphs[0]?.slug ?? "");
    setActiveSlug(targetSlug);
  }, []);

  useEffect(() => {
    refreshLibrary().catch((err) => {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    });
  }, [refreshLibrary]);

  // Apply light/dark theme class
  const isDark =
    prefs.theme === "dark" ||
    (prefs.theme === "system" &&
      (typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-color-scheme: dark)").matches));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Persist preferences whenever they change after initial load
  const prefsMount = useRef(false);
  useEffect(() => {
    if (!prefsReady) return;
    if (!prefsMount.current) {
      prefsMount.current = true;
      return;
    }
    savePreferences(prefs).catch(() => {});
  }, [prefs, prefsReady]);

  // Load active graph bundle & per-subject state
  useEffect(() => {
    if (!activeSlug) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    setActiveTab("map");

    Promise.all([loadGraphBundle(activeSlug), loadSubjectState(activeSlug)])
      .then(async ([{ source, bundle }, userState]) => {
        const model = await buildGraphModelWithLayout(bundle);
        if (cancelled) return;
        setLoaded({ moves: noMoves, slug: activeSlug, source, bundle, model, userState });
        setSaved(true);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  const handleSelectGraph = (slug: string) => {
    setActiveSlug(slug);
    setPrefs((prev) => ({ ...prev, activeGraphSlug: slug }));
  };

  const handleUpdateUserState = useCallback(
    (updater: (prev: SubjectUserState) => SubjectUserState) => {
      setLoaded((current) => {
        if (!current) return current;
        const nextState = updater(current.userState);
        saveSubjectState(current.slug, nextState)
          .then((ok) => setSaved(ok))
          .catch(() => setSaved(false));
        return { ...current, userState: nextState };
      });
    },
    [],
  );

  const handleChangeExpanded = useCallback(
    (updater: (prev: Record<string, boolean>) => Record<string, boolean>) => {
      setPrefs((prev) => ({
        ...prev,
        expandedSections: updater(prev.expandedSections),
      }));
    },
    [],
  );

  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const handleSaveBundle = useCallback(
    async (
      nextBundle: DatasetBundle,
      moves: Moves,
    ): Promise<{ ok: boolean; errors?: string[] }> => {
      if (!loaded) return { ok: false, errors: ["No active graph loaded."] };
      if (pending.current) return { ok: false, errors: ["Please wait for the previous save."] };
      pending.current = true;
      setBusy(true);
      try {
        const nextModel = await buildGraphModelWithLayout(nextBundle);
        const res = await saveGraphBundle(loaded.slug, nextBundle);
        if (!res.ok) {
          return {
            ok: false,
            errors: res.issues.length ? res.issues : [res.error],
          };
        }
        setLoaded((prev) =>
          prev && prev.bundle === loaded.bundle
            ? { ...prev, moves, bundle: nextBundle, model: nextModel }
            : prev,
        );
        listGraphs()
          .then((listing) => setGraphs(listing.graphs))
          .catch(() => {});
        return { ok: true };
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [loaded],
  );

  const handleCloneToLocal = async () => {
    if (!loaded || cloning) return;
    setCloning(true);
    try {
      const { slug } = await cloneGraphToLocal(loaded.slug);
      await refreshLibrary(slug);
      setPrefs((prev) => ({ ...prev, activeGraphSlug: slug }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCloning(false);
    }
  };

  const handleCreateGraph = async (input: CreateGraphInput) => {
    const { slug } = await createLocalGraph(input);
    setCreatingGraph(false);
    await refreshLibrary(slug);
    setPrefs((prev) => ({ ...prev, activeGraphSlug: slug }));
  };

  const extension = useMemo(
    () => getExtension(loaded?.model.subject.extensionId),
    [loaded?.model.subject.extensionId],
  );

  const extensionLessonFor = useMemo(() => {
    if (!extension) return undefined;
    return (conceptId: string) => {
      const tabId = extension.conceptToTab[conceptId];
      if (!tabId) return undefined;
      return {
        label: "Try the interactive lesson",
        open: () => {
          setActiveTab(tabId);
          window.scrollTo(0, 0);
        },
      };
    };
  }, [extension]);

  const toggleTheme = () => {
    setPrefs((prev) => ({ ...prev, theme: isDark ? "light" : "dark" }));
  };

  return (
    <main className={activeTab === "map" ? "lab mapping" : "lab"}>
      <div className="wrap">
        <header className="appHeader">
          <div className="brand">
            <span className="logo">◈</span> KNOWLEDGE GRAPH
          </div>
          <div className="headerControls">
            <label htmlFor="graph-select" className="srOnly">
              Select knowledge graph
            </label>
            <select
              id="graph-select"
              value={activeSlug}
              onChange={(e) => handleSelectGraph(e.target.value)}
              disabled={busy || graphs.length === 0}
            >
              {graphs.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.title}
                  {g.source === "demo" ? " (Demo)" : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="iconBtn"
              title="Rescan local graphs"
              aria-label="Rescan local graphs"
              onClick={() => refreshLibrary(activeSlug)}
            >
              ↻
            </button>
            {storageMode === "disk" && (
              <button
                type="button"
                className="themeBtn"
                title="Create a new local knowledge graph in ~/.knowledge-graph/graphs/"
                onClick={() => setCreatingGraph(true)}
              >
                + New graph
              </button>
            )}
            {storageMode === "disk" && loaded?.source === "demo" && (
              <button
                type="button"
                className="themeBtn"
                disabled={cloning}
                title="Clone this demo graph into ~/.knowledge-graph/graphs/ so you can edit and expand it"
                onClick={handleCloneToLocal}
              >
                {cloning ? "Cloning…" : "Clone to edit"}
              </button>
            )}
            <span
              className="storageBadge"
              title={
                storageMode === "disk"
                  ? "Reading local graphs & saving state to ~/.knowledge-graph/"
                  : "Static mode — using bundled demo & browser storage"
              }
            >
              {storageMode === "disk" ? "Local" : "Browser"}
            </span>
            <button
              type="button"
              className="themeBtn"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? "☀ Light" : "☾ Dark"}
            </button>
          </div>
        </header>

          <nav aria-label="Views">
            <button
              aria-pressed={activeTab === "map"}
              onClick={() => setActiveTab("map")}
            >
              Knowledge map
            </button>
            <button
              aria-pressed={activeTab === "notebook"}
              onClick={() => {
                setActiveTab("notebook");
                window.scrollTo(0, 0);
              }}
            >
              Q&amp;A + Notes
            </button>
            {extension &&
              extension.tabs.map((tab) => (
                <button
                  key={tab.id}
                  aria-pressed={activeTab === tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    window.scrollTo(0, 0);
                  }}
                >
                  {tab.prefix && <small>{tab.prefix}</small>}
                  {tab.label}
                </button>
              ))}
          </nav>

          {error ? (
            <div className="emptyState">
              <h2>Could not load knowledge graph</h2>
              <p>{error}</p>
            </div>
          ) : loading || !loaded ? (
            <div className="emptyState">
              <p>Loading knowledge graph…</p>
            </div>
          ) : activeTab === "map" ? (
            <Graph
              key={loaded.slug}
              model={loaded.model}
              bundle={loaded.bundle}
              canEdit={storageMode === "disk" && loaded.source === "local"}
              busy={busy}
              moves={loaded.moves}
              onSaveBundle={handleSaveBundle}
              userState={loaded.userState ?? defaultSubjectState()}
              onUpdateUserState={handleUpdateUserState}
              saved={saved}
              storageMode={storageMode}
              autoFocus={prefs.mapAutoFocus}
              onChangeAutoFocus={(mapAutoFocus) => setPrefs(prev => ({ ...prev, mapAutoFocus }))}
              expanded={prefs.expandedSections}
              onChangeExpanded={handleChangeExpanded}
              initialSelection={pendingJump}
              extensionLessonFor={extensionLessonFor}
            />
          ) : activeTab === "notebook" ? (
            <Notebook
              model={loaded.model}
              onJumpToEntity={(entityId) => {
                setPendingJump({ id: entityId, nonce: Date.now() });
                setActiveTab("map");
              }}
            />
          ) : extension ? (
            extension.renderTab(activeTab, setActiveTab)
          ) : null}
        </div>
        {creatingGraph && (
          <NewGraphModal
            onCreate={handleCreateGraph}
            onClose={() => setCreatingGraph(false)}
          />
        )}
      </main>
  );
}
