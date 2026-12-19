import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState, type ReactNode } from "react";
import {
  choices,
  defaults,
  mapFontIds,
  type Appearance,
  type MapFontId,
  type NodeStyle,
} from "./schema/appearance";
import { mapFonts, useMapFont } from "./mapFonts";
import { NodeFace, outline, TextureDefs } from "./NodeFace";
import { cn } from "./lib/cn";
import { FrameIcon } from "./components/icons/frame";
import { SettingsIcon } from "./components/icons/settings";
import { WaypointsIcon } from "./components/icons/waypoints";
import type { AnimatedIcon, AnimatedIconHandle } from "./components/icons/types";
import { IconButton } from "./components/ui/IconButton";
import { Button } from "./components/ui/Button";
import { Dialog } from "./components/ui/Dialog";
import { Select, type SelectOption } from "./components/ui/Select";

export type SettingsSection = "nodes" | "canvas";

const sections: ReadonlyArray<{
  id: SettingsSection;
  label: string;
  icon: AnimatedIcon;
}> = [
  { id: "nodes", label: "Nodes", icon: WaypointsIcon },
  { id: "canvas", label: "Canvas", icon: FrameIcon },
];

const meanings = [
  { key: "concept", label: "Concepts", sample: "Machine learning" },
  { key: "thing", label: "Things", sample: "Ada Lovelace" },
] as const;

const previewColor = "#438e87";

const title = (s: string) => s[0].toUpperCase() + s.slice(1);

const choiceOptions = Object.fromEntries(
  (Object.keys(choices) as (keyof typeof choices)[]).map((key) => [
    key,
    choices[key].map((value) => ({ value, label: title(value) })),
  ]),
) as {
  [K in keyof typeof choices]: SelectOption<(typeof choices)[K][number]>[];
};

const colorModeOptions: SelectOption<"group" | "custom">[] = [
  { value: "group", label: "Group color" },
  { value: "custom", label: "Custom" },
];

const fontOptions: SelectOption<MapFontId>[] = mapFontIds.map((value) => {
  const { label, kind, family } = mapFonts[value];
  return {
    value,
    label: <span style={{ fontFamily: family }}>{label}</span>,
    textValue: label,
    hint: kind,
  };
});

const fluid = { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

function NavTab({
  id,
  panelId,
  label,
  icon: Icon,
  active,
  navId,
  onSelect,
  onStep,
}: {
  id: string;
  panelId: string;
  label: string;
  icon: AnimatedIcon;
  active: boolean;
  navId: string;
  onSelect: () => void;
  onStep: (delta: number) => void;
}) {
  const iconRef = useRef<AnimatedIconHandle>(null);
  return (
    <button
      id={id}
      type="button"
      role="tab"
      aria-selected={active}
      aria-controls={panelId}
      tabIndex={active ? 0 : -1}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          e.preventDefault();
          onStep(1);
        } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          e.preventDefault();
          onStep(-1);
        }
      }}
      onPointerEnter={(e) =>
        e.pointerType !== "touch" && iconRef.current?.startAnimation()
      }
      onPointerLeave={() => iconRef.current?.stopAnimation()}
      onFocus={(e) =>
        e.currentTarget.matches(":focus-visible") &&
        iconRef.current?.startAnimation()
      }
      onBlur={() => iconRef.current?.stopAnimation()}
      className={cn(
        "relative flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-left text-sm font-medium transition-colors select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        active
          ? "text-accent"
          : "text-muted hover:bg-accent/7 hover:text-ink",
      )}
    >
      {active && (
        <motion.span
          layoutId={navId}
          transition={fluid}
          aria-hidden="true"
          className="absolute inset-0 rounded-control bg-accent/12"
        />
      )}
      <Icon
        ref={iconRef}
        size={16}
        aria-hidden="true"
        className="pointer-events-none relative"
      />
      <span className="relative">{label}</span>
    </button>
  );
}

function Switch({
  id,
  checked,
  onChange,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        checked ? "bg-accent" : "bg-line",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block size-5 rounded-full bg-surface shadow-raised transition-transform duration-200",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

function SettingRow({
  label,
  controlId,
  children,
}: {
  label: string;
  controlId: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-3.5 py-3">
      <label
        htmlFor={controlId}
        className="cursor-pointer text-sm font-medium text-ink select-none"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function NodesSection({
  draft,
  onChange,
}: {
  draft: Appearance;
  onChange: (next: Appearance) => void;
}) {
  const baseId = useId();
  const font = useMapFont(draft.font);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {meanings.map(({ key: meaning, label, sample }) => {
        const style = draft[meaning];
        const update = (patch: Partial<NodeStyle>) =>
          onChange({ ...draft, [meaning]: { ...style, ...patch } });
        const colorModeId = `${baseId}-${meaning}-color-mode`;
        const customColorId = `${baseId}-${meaning}-color`;
        return (
          <fieldset
            key={meaning}
            className="min-w-0 rounded-card border border-line bg-canvas/35 p-3.5"
          >
            <legend className="px-1 text-sm font-semibold text-ink">
              {label}
            </legend>
            <svg
              viewBox="-126 -44 252 88"
              className="mb-3 w-full rounded-control border border-line/60 bg-canvas"
              aria-label={label + " preview"}
              role="img"
              style={{ fontFamily: mapFonts[font].family }}
            >
              <TextureDefs prefix={meaning} />
              <NodeFace
                {...{ meaning, style, font }}
                inherited={previewColor}
                prefix={meaning}
                name={sample}
              />
            </svg>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.keys(choices) as (keyof typeof choices)[]).map((key) => {
                const fieldId = `${baseId}-${meaning}-${key}`;
                return (
                  <div key={key} className="grid gap-1">
                    <label htmlFor={fieldId} className="text-xs text-muted">
                      {title(key)}
                    </label>
                    <Select
                      id={fieldId}
                      size="sm"
                      className="w-full"
                      value={style[key]}
                      options={choiceOptions[key]}
                      onChange={(next) => update({ [key]: next })}
                    />
                  </div>
                );
              })}
              <div className="grid gap-1">
                <label htmlFor={colorModeId} className="text-xs text-muted">
                  Color
                </label>
                <Select
                  id={colorModeId}
                  size="sm"
                  className="w-full"
                  value={style.color ? "custom" : "group"}
                  options={colorModeOptions}
                  onChange={(next) =>
                    update({
                      color: next === "group" ? undefined : previewColor,
                    })
                  }
                />
              </div>
              {style.color && (
                <label className="grid gap-1">
                  <span className="text-xs text-muted">Custom color</span>
                  <span className="relative flex h-7 w-full cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-2 text-xs text-ink transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent hover:border-[color-mix(in_srgb,var(--mint)_45%,var(--line))]">
                    <span
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rounded-sm border border-line"
                      style={{ background: style.color }}
                    />
                    <span className="truncate font-mono">{style.color}</span>
                    <input
                      id={customColorId}
                      type="color"
                      className="srOnly"
                      value={style.color}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                  </span>
                </label>
              )}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

function CanvasSection({
  draft,
  onChange,
}: {
  draft: Appearance;
  onChange: (next: Appearance) => void;
}) {
  const gridToggleId = useId();
  const fontId = useId();
  const font = useMapFont(draft.font);
  return (
    <div className="grid gap-4">
      <div
        aria-label="Canvas preview"
        role="img"
        className="relative grid h-44 w-full place-items-center overflow-hidden rounded-card border border-line bg-[color-mix(in_srgb,var(--plane)_42%,var(--bg))]"
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 bg-[radial-gradient(color-mix(in_srgb,var(--muted)_24%,transparent)_1px,transparent_1.2px)] bg-[length:20px_20px] transition-opacity duration-300 motion-reduce:transition-none",
            draft.showGrid ? "opacity-100" : "opacity-0",
          )}
        />
        <svg
          aria-hidden="true"
          viewBox="-280 -84 560 168"
          className="relative h-full w-full"
          style={{ fontFamily: mapFonts[font].family }}
        >
          <TextureDefs prefix="canvas" />
          <path
            d={outline(520, 148, 20, "rounded")}
            fill={previewColor}
            fillOpacity={0.06}
            stroke={previewColor}
            strokeOpacity={0.4}
            strokeWidth={2}
          />
          <text
            textAnchor="middle"
            y={-36}
            fontSize={30}
            fontWeight={650}
            fill="var(--ink)"
          >
            Model architecture
          </text>
          {(["concept", "thing"] as const).map((meaning, i) => (
            <g key={meaning} transform={`translate(${i ? 122 : -122} 24)`}>
              <NodeFace
                {...{ meaning, font }}
                style={draft[meaning]}
                inherited={previewColor}
                prefix="canvas"
                name={i ? "BigScience Workshop" : "Grouped-query attention"}
              />
            </g>
          ))}
        </svg>
      </div>
      <div className="divide-y divide-line rounded-card border border-line bg-canvas/35">
        <SettingRow label="Font" controlId={fontId}>
          <Select
            id={fontId}
            className="w-64"
            value={draft.font}
            options={fontOptions}
            onChange={(font) => onChange({ ...draft, font })}
          />
        </SettingRow>
        <SettingRow label="Dots & grid" controlId={gridToggleId}>
          <Switch
            id={gridToggleId}
            checked={draft.showGrid}
            onChange={(showGrid) => onChange({ ...draft, showGrid })}
          />
        </SettingRow>
      </div>
    </div>
  );
}

export function SettingsContent({
  draft,
  onChange,
  onReset,
  onCancel,
  onSave,
  initialSection = "nodes",
}: {
  draft: Appearance;
  onChange: (next: Appearance) => void;
  onReset: () => void;
  onCancel: () => void;
  onSave: () => void;
  initialSection?: SettingsSection;
}) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const navId = useId();
  const activeIndex = sections.findIndex((s) => s.id === section);

  const stepSection = (delta: number) => {
    const next = sections[(activeIndex + delta + sections.length) % sections.length];
    setSection(next.id);
    document.getElementById(`${navId}-tab-${next.id}`)?.focus();
  };

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-[156px_minmax(0,1fr)]">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex gap-1 border-b border-line pb-3 sm:flex-col sm:border-r sm:border-b-0 sm:pr-4 sm:pb-0"
        >
          {sections.map((item) => (
            <NavTab
              key={item.id}
              id={`${navId}-tab-${item.id}`}
              panelId={`${navId}-panel-${item.id}`}
              label={item.label}
              icon={item.icon}
              active={section === item.id}
              navId={navId}
              onSelect={() => setSection(item.id)}
              onStep={stepSection}
            />
          ))}
        </div>
        <div className="min-w-0 sm:min-h-[360px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={section}
              id={`${navId}-panel-${section}`}
              role="tabpanel"
              aria-labelledby={`${navId}-tab-${section}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {section === "nodes" ? (
                <NodesSection draft={draft} onChange={onChange} />
              ) : (
                <CanvasSection draft={draft} onChange={onChange} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3 max-[380px]:gap-1 max-[380px]:[&_button]:px-2">
        <Button variant="ghost" className="mr-auto" onClick={onReset}>
          Reset defaults
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="solid" onClick={onSave}>
          Save
        </Button>
      </div>
    </>
  );
}

export function AppearanceSettings({
  value,
  onSave,
}: {
  value: Appearance;
  onSave: (next: Appearance) => void;
}) {
  const [draft, setDraft] = useState<Appearance>();
  return (
    <>
      <IconButton
        icon={SettingsIcon}
        label="Settings"
        variant="ghost"
        tooltipSide="bottom"
        onClick={() => setDraft(value)}
      />
      <Dialog
        open={!!draft}
        title="Settings"
        onClose={() => setDraft(undefined)}
        className="max-w-3xl"
      >
        {draft && (
          <SettingsContent
            draft={draft}
            onChange={setDraft}
            onReset={() => setDraft(defaults)}
            onCancel={() => setDraft(undefined)}
            onSave={() => {
              onSave(draft);
              setDraft(undefined);
            }}
          />
        )}
      </Dialog>
    </>
  );
}
