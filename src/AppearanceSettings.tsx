import { useState } from "react";
import {
  choices,
  defaults,
  type Appearance,
  type NodeStyle,
} from "./schema/appearance";
import { NodeFace, TextureDefs } from "./NodeFace";
import { SettingsIcon } from "./components/icons/settings";
import { IconButton } from "./components/ui/IconButton";
import { Button } from "./components/ui/Button";
import { Dialog } from "./components/ui/Dialog";

const field =
  "h-8 min-w-0 w-full rounded-control border border-line bg-surface px-2 text-sm text-ink focus-visible:outline-accent";
const title = (s: string) => s[0].toUpperCase() + s.slice(1);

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
        label="Node appearance"
        variant="ghost"
        tooltipSide="bottom"
        onClick={() => setDraft(value)}
      />
      <Dialog
        open={!!draft}
        title="Node appearance"
        onClose={() => setDraft(undefined)}
        description="Customize Concepts and Things across all maps."
        className="max-w-2xl"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {draft &&
            (["concept", "thing"] as const).map((meaning) => {
              const style = draft[meaning];
              const update = (patch: Partial<NodeStyle>) =>
                setDraft({ ...draft, [meaning]: { ...style, ...patch } });
              return (
                <fieldset key={meaning} className="min-w-0">
                  <legend className="font-semibold">{title(meaning)}</legend>
                  <svg
                    viewBox="-126 -44 252 88"
                    className="my-2 w-full rounded-card bg-canvas"
                    aria-label={title(meaning) + " preview"}
                    role="img"
                  >
                    <TextureDefs prefix={meaning} />
                    <NodeFace
                      {...{ meaning, style }}
                      inherited="#438e87"
                      prefix={meaning}
                      name={meaning === "concept" ? "RLHF" : "Dataset"}
                    />
                  </svg>
                  <div className="grid grid-cols-2 gap-3">
                    {(Object.keys(choices) as (keyof typeof choices)[]).map(
                      (key) => (
                        <label
                          key={key}
                          className="grid gap-1 text-sm text-muted"
                        >
                          {title(key)}
                          <select
                            className={field}
                            value={style[key]}
                            onChange={(e) => update({ [key]: e.target.value })}
                          >
                            {choices[key].map((option) => (
                              <option key={option} value={option}>
                                {title(option)}
                              </option>
                            ))}
                          </select>
                        </label>
                      ),
                    )}
                    <label className="grid gap-1 text-sm text-muted">
                      Color
                      <select
                        className={field}
                        value={style.color ? "custom" : "group"}
                        onChange={(e) =>
                          update({
                            color:
                              e.target.value === "group"
                                ? undefined
                                : "#438e87",
                          })
                        }
                      >
                        <option value="group">Group color</option>
                        <option value="custom">Custom</option>
                      </select>
                    </label>
                    {style.color && (
                      <label className="grid gap-1 text-sm text-muted">
                        Custom color
                        <input
                          type="color"
                          className={field}
                          value={style.color}
                          onChange={(e) => update({ color: e.target.value })}
                        />
                      </label>
                    )}
                  </div>
                </fieldset>
              );
            })}
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => setDraft(defaults)}
          >
            Reset defaults
          </Button>
          <Button onClick={() => setDraft(undefined)}>Cancel</Button>
          <Button
            variant="solid"
            onClick={() => {
              if (draft) onSave(draft);
              setDraft(undefined);
            }}
          >
            Save
          </Button>
        </div>
      </Dialog>
    </>
  );
}
