import { AppearanceSettings } from "./AppearanceSettings";
import type { NodeClipboard } from "./engine/clipboard";
import { noMoves, type Moves } from "./engine/moves";
import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { renameGraph } from "./engine/renameGraph";
import { SquarePenIcon } from "./components/icons/square-pen";
import { NewGraphModal, RenameGraphModal } from "./Editor";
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
import { BookTextIcon } from "./components/icons/book-text";
import { CopyIcon } from "./components/icons/copy";
import { EarthIcon } from "./components/icons/earth";
import { FolderPlusIcon } from "./components/icons/folder-plus";
import { FoldersIcon } from "./components/icons/folders";
import { LoaderCircleIcon } from "./components/icons/loader-circle";
import { MoonIcon } from "./components/icons/moon";
import { RefreshCwIcon } from "./components/icons/refresh-cw";
import { SunIcon } from "./components/icons/sun";
import type {
  AnimatedIcon,
  AnimatedIconHandle,
  AnimatedIconProps,
} from "./components/icons/types";
import { WaypointsIcon } from "./components/icons/waypoints";
import { IconButton } from "./components/ui/IconButton";
import { Select } from "./components/ui/Select";
import { Tooltip } from "./components/ui/Tooltip";
import { cn } from "./lib/cn";

const fluid = [0.22, 1, 0.36, 1] as const;

// The theme button's icon: sun and moon stacked, cross-fading and turning when the theme flips.
const DarkContext = createContext(false);
const ThemeIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ size, className, ...props }, ref) => {
    const dark = useContext(DarkContext);
    const sun = useRef<AnimatedIconHandle>(null);
    const moon = useRef<AnimatedIconHandle>(null);
    useImperativeHandle(
      ref,
      () => ({
        startAnimation: () => (dark ? sun : moon).current?.startAnimation(),
        stopAnimation: () => {
          sun.current?.stopAnimation();
          moon.current?.stopAnimation();
        },
      }),
      [dark],
    );
    const layer =
      "col-start-1 row-start-1 transition duration-500 motion-reduce:transform-none";
    return (
      <span className={cn("inline-grid", className)} {...props}>
        <SunIcon
          ref={sun}
          size={size}
          className={cn(layer, dark ? "rotate-0 opacity-100" : "-rotate-90 scale-50 opacity-0")}
        />
        <MoonIcon
          ref={moon}
          size={size}
          className={cn(layer, dark ? "rotate-90 scale-50 opacity-0" : "rotate-0 opacity-100")}
        />
      </span>
    );
  },
);

// One view tab. Built-in views show an animated icon with a tooltip; lesson tabs keep their names.
function TabButton({
  active,
  onSelect,
  icon: Icon,
  label,
  children,
}: {
  active: boolean;
  onSelect: () => void;
  icon?: AnimatedIcon;
  label?: string;
  children?: ReactNode;
}) {
  const iconRef = useRef<AnimatedIconHandle>(null);
  const button = (
    <button
      type="button"
      aria-pressed={active}
      aria-label={Icon ? label : undefined}
      onClick={onSelect}
      onPointerEnter={() => iconRef.current?.startAnimation()}
      onPointerLeave={() => iconRef.current?.stopAnimation()}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) iconRef.current?.startAnimation();
      }}
      onBlur={() => iconRef.current?.stopAnimation()}
      className={cn(
        "relative -mb-px flex cursor-pointer items-center rounded-t-control border-0 bg-transparent gap-2 px-4 py-2.5 font-sans text-sm font-semibold text-muted transition",
        "hover:bg-accent/7 hover:text-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
        "max-[900px]:p-[7px] max-[900px]:text-sm",
        active && "bg-accent/7 text-accent",
      )}
    >
      {Icon && <Icon ref={iconRef} size={20} aria-hidden="true" className="pointer-events-none" />}
      {children}
      {active && (
        <motion.span
          layoutId="active-tab"
          aria-hidden="true"
          transition={{ duration: 0.3, ease: fluid }}
          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent"
        />
      )}
    </button>
  );
  return Icon ? (
    <Tooltip content={label} side="bottom" describe={false}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}

type LoadedGraphState = {
  moves: Moves;
  slug: string;
  source: "demo" | "local";
  bundle: DatasetBundle;
  model: GraphModel;
  userState: SubjectUserState;
};

export default function App() {
  const [clipboard, setClipboard] = useState<NodeClipboard | null>(null);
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
  const [renamingGraph, setRenamingGraph] = useState(false);
  const [creatingGraph, setCreatingGraph] = useState(false);
  const [pendingJump, setPendingJump] = useState<{
    id: string;
    nonce: number;
  } | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<{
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

  // Load active mind map bundle & per-subject state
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
      if (!loaded) return { ok: false, errors: ["No active mind map loaded."] };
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
        if (nextBundle.subject.title !== loaded.bundle.subject.title) {
          setGraphs((prev) => prev.map((g) =>
            g.slug === loaded.slug ? { ...g, title: nextBundle.subject.title } : g,
          ));
        }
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

  const isMap = activeTab === "map";
  const openTab = (tabId: string) => {
    setActiveTab(tabId);
    window.scrollTo(0, 0);
  };

  let view: ReactNode;
  const storageLabel =
    storageMode === "disk"
      ? "Mind maps and progress are saved on this device"
      : "Browser · bundled demo, progress kept in this browser";

  let viewKey: string;
  const canEdit = storageMode === "disk" && loaded?.source === "local" &&
    loaded.slug === activeSlug && !loading && !error;
  if (error) {
    viewKey = "error";
    view = (
      <div className="px-4 py-12 text-center text-muted" role="alert">
        <h2 className="text-[32px] leading-tight font-semibold tracking-[-0.03em] text-ink">
          Could not load mind map
        </h2>
        <p className="mx-auto mt-3 max-w-[900px] text-[19px] text-muted">{error}</p>
      </div>
    );
  } else if (loading || !loaded) {
    viewKey = "loading";
    view = (
      <div className="grid place-items-center px-4 py-12 text-muted" role="status">
        <span className="motion-safe:animate-spin">
          <LoaderCircleIcon size={28} aria-hidden="true" />
        </span>
        <span className="sr-only">Loading mind map…</span>
      </div>
    );
  } else if (isMap) {
    viewKey = "map:" + loaded.slug;
    view = (
      <Graph
        key={loaded.slug}
        clipboard={clipboard}
        onCopyNode={setClipboard}
        model={loaded.model}
        bundle={loaded.bundle}
        canEdit={canEdit}
        busy={busy}
        moves={loaded.moves}
        onSaveBundle={handleSaveBundle}
        userState={loaded.userState ?? defaultSubjectState()}
        onUpdateUserState={handleUpdateUserState}
        saved={saved}
        storageMode={storageMode}
        appearance={prefs.appearance}
        autoFocus={prefs.mapAutoFocus}
        onChangeAutoFocus={(mapAutoFocus) => setPrefs((prev) => ({ ...prev, mapAutoFocus }))}
        questionsOpen={prefs.questionsOpen}
        onChangeQuestionsOpen={(questionsOpen) => setPrefs((prev) => ({ ...prev, questionsOpen }))}
        expanded={prefs.expandedSections}
        onChangeExpanded={handleChangeExpanded}
        initialSelection={pendingJump}
        initialQuestion={pendingQuestion}
        extensionLessonFor={extensionLessonFor}
      />
    );
  } else if (activeTab === "notebook") {
    viewKey = "notebook:" + loaded.slug;
    view = (
      <Notebook
        model={loaded.model}
        onJumpToEntity={(entityId) => {
          setPendingJump({ id: entityId, nonce: Date.now() });
          setActiveTab("map");
        }}
        onJumpToQuestion={(questionId) => {
          setPrefs((prev) => ({ ...prev, questionsOpen: true }));
          setPendingQuestion({ id: questionId, nonce: Date.now() });
          setActiveTab("map");
        }}
      />
    );
  } else {
    viewKey = "tab:" + activeTab + ":" + loaded.slug;
    view = extension ? extension.renderTab(activeTab, setActiveTab) : null;
  }

  const canClone = storageMode === "disk" && loaded?.source === "demo";

  return (
    <main
      className={cn(
        "lab min-h-screen bg-canvas font-sans text-[17px] leading-[1.48] text-ink transition-[padding] duration-300",
        isMap
          ? "px-[2.6vw] pt-5 pb-8 max-[880px]:pt-4"
          : "px-[5vw] pt-8 pb-[100px] max-[1200px]:px-[4vw] max-[1200px]:py-5",
      )}
    >
      <div className={cn("mx-auto transition-[max-width] duration-300", isMap ? "max-w-full" : "max-w-[1520px]")}>
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 font-sans tracking-normal normal-case">
          <div className="flex items-center gap-2.5 font-serif text-[26px] leading-tight tracking-[-0.045em]">
            <svg aria-hidden="true" className="size-8 text-accent" viewBox="0 0 32 32" fill="currentColor">
              <path d="M5 16h6c7 0 3-10 12-10M11 16c7 0 3 10 12 10" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="5" cy="16" r="4" />
              <circle cx="25" cy="6" r="4" />
              <circle cx="25" cy="26" r="4" />
            </svg>
            My Mind Map
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm leading-[1.3]">
            <AnimatePresence initial={false}>
              {canClone && (
                <motion.div
                  key="clone"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.2, ease: fluid }}
                  className="flex"
                >
                  <IconButton
                    icon={cloning ? LoaderCircleIcon : CopyIcon}
                    label={cloning ? "Cloning…" : "Clone to edit"}
                    disabled={cloning}
                    onClick={handleCloneToLocal}
                    className={cn(cloning && "[&_svg]:motion-safe:animate-spin")}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            <Select
              aria-label="Mind map"
              value={activeSlug}
              onChange={handleSelectGraph}
              disabled={busy || graphs.length === 0}
              className="w-[min(320px,60vw)]"
              options={graphs.map((g) => ({
                value: g.slug,
                label: g.title,
                hint: g.source === "demo" ? "Demo" : undefined,
              }))}
            />
            {canEdit && (
              <IconButton
                icon={SquarePenIcon}
                label="Rename mind map"
                disabled={busy}
                onClick={() => setRenamingGraph(true)}
              />
            )}
            <IconButton
              icon={RefreshCwIcon}
              label="Rescan local mind maps"
              onClick={() => refreshLibrary(activeSlug)}
            />
            {storageMode === "disk" && (
              <IconButton
                icon={FolderPlusIcon}
                label="New mind map"
                onClick={() => setCreatingGraph(true)}
              />
            )}
            <Tooltip
              content={storageLabel}
              describe={false}
            >
              <span
                tabIndex={0}
                role="img"
                aria-label={storageLabel}
                className="inline-grid size-8 place-items-center rounded-full text-muted transition hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {storageMode === "disk" ? (
                  <FoldersIcon size={17} aria-hidden="true" />
                ) : (
                  <EarthIcon size={17} aria-hidden="true" />
                )}
              </span>
            </Tooltip>
            <AppearanceSettings value={prefs.appearance} onSave={appearance => setPrefs(prev => ({ ...prev, appearance }))}/>
            <DarkContext.Provider value={isDark}>
              <IconButton
                icon={ThemeIcon}
                label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                onClick={toggleTheme}
              />
            </DarkContext.Provider>
          </div>
        </header>

        <nav
          aria-label="Views"
          className={cn(
            "flex flex-wrap items-center gap-[3px] max-[880px]:flex-nowrap max-[880px]:overflow-x-auto max-[880px]:whitespace-nowrap max-[880px]:[&>button]:shrink-0 border-b border-line transition-[margin] duration-300",
            isMap ? "mt-4 mb-3 max-[880px]:gap-0" : "mt-[22px] mb-[34px]",
          )}
        >
          <TabButton
            active={isMap}
            onSelect={() => setActiveTab("map")}
            icon={WaypointsIcon}
            label="Knowledge map"
          />
          <TabButton
            active={activeTab === "notebook"}
            onSelect={() => openTab("notebook")}
            icon={BookTextIcon}
            label="Q&A and notes"
          />
          {extension && extension.tabs.length > 0 && (
            <span aria-hidden="true" className="mx-2 h-5 w-px bg-line" />
          )}
          {extension &&
            extension.tabs.map((tab) => (
              <TabButton
                key={tab.id}
                active={activeTab === tab.id}
                onSelect={() => openTab(tab.id)}
              >
                {tab.prefix && (
                  <span className="mr-[9px] font-mono text-sm font-normal opacity-85 max-[900px]:hidden">
                    {tab.prefix}
                  </span>
                )}
                {tab.label}
              </TabButton>
            ))}
        </nav>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={viewKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: fluid }}
          >
            {view}
          </motion.div>
        </AnimatePresence>
      </div>
      {renamingGraph && canEdit && loaded && (
        <RenameGraphModal
          title={loaded.bundle.subject.title}
          onClose={() => setRenamingGraph(false)}
          onRename={async (title) => {
            const next = renameGraph(loaded.bundle, title);
            const result = await handleSaveBundle(next, loaded.moves);
            if (!result.ok) throw new Error(result.errors?.join(" ") || "Could not rename mind map.");
          }}
        />
      )}
      {creatingGraph && (
        <NewGraphModal
          onCreate={handleCreateGraph}
          onClose={() => setCreatingGraph(false)}
        />
      )}
    </main>
  );
}
