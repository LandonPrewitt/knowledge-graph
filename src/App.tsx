import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildGraphModelWithLayout, type GraphModel } from "./engine/graphModel";
import { getExtension } from "./extensions/registry";
import Graph from "./Graph";
import type { Preferences, SubjectUserState } from "./schema";
import {
  defaultPreferences,
  defaultSubjectState,
  listGraphs,
  loadGraphBundle,
  loadPreferences,
  loadSubjectState,
  savePreferences,
  saveSubjectState,
  type GraphSummary,
  type StorageMode,
} from "./storage/api";
import "./lab.css";

type LoadedGraphState = {
  slug: string;
  source: "demo" | "local";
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
        setLoaded({ slug: activeSlug, source, model, userState });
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
    <>
      <button
        type="button"
        className="themeToggle"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDark ? "☀ Light" : "☾ Dark"}
      </button>

      <main className={activeTab === "map" ? "lab mapping" : "lab"}>
        <div className="wrap">
          <header className="appHeader">
            <div className="brand">
              <span className="logo">◈</span> KNOWLEDGE GRAPH
            </div>
            <div className="graphSwitcher">
              <label htmlFor="graph-select" className="srOnly">
                Select knowledge graph
              </label>
              <select
                id="graph-select"
                value={activeSlug}
                onChange={(e) => handleSelectGraph(e.target.value)}
                disabled={graphs.length === 0}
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
                className="refreshBtn"
                title="Rescan local graphs"
                aria-label="Rescan local graphs"
                onClick={() => refreshLibrary(activeSlug)}
              >
                ↻
              </button>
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
            </div>
          </header>

          {extension && (
            <nav aria-label="Views">
              <button
                aria-pressed={activeTab === "map"}
                onClick={() => setActiveTab("map")}
              >
                Knowledge map
              </button>
              {extension.tabs.map((tab) => (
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
          )}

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
              userState={loaded.userState ?? defaultSubjectState()}
              onUpdateUserState={handleUpdateUserState}
              saved={saved}
              storageMode={storageMode}
              expanded={prefs.expandedSections}
              onChangeExpanded={handleChangeExpanded}
              extensionLessonFor={extensionLessonFor}
            />
          ) : extension ? (
            extension.renderTab(activeTab, setActiveTab)
          ) : null}
        </div>
      </main>
    </>
  );
}
