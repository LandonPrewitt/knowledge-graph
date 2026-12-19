import { AnimatePresence, motion } from "motion/react";

import { XIcon } from "../components/icons/x";
import { IconButton } from "../components/ui/IconButton";
import { Select } from "../components/ui/Select";
import { isVisualId, visualIds, visualName } from "./catalog";

const fluid = { duration: 0.22, ease: [0.22, 1, 0.36, 1] } as const;

/** Adds and removes a node's visuals; picking one from the list adds it. */
export function VisualsEditor({
  visuals,
  onChange,
  disabled,
}: {
  visuals: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const available = visualIds.filter((id) => !visuals.includes(id));
  return (
    <div className="flex flex-col">
      <Select
        aria-label="Add a visual"
        className="h-[38px] w-full rounded-lg bg-canvas font-normal"
        placeholder={available.length ? "Add a visual…" : "Every visual is added"}
        value=""
        onChange={(id) => onChange([...visuals, id])}
        disabled={disabled || !available.length}
        options={available.map((id) => ({ value: id, label: visualName(id) }))}
      />
      <AnimatePresence initial={false}>
        {visuals.map((id) => (
          <motion.div
            key={id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={fluid}
            className="overflow-hidden"
          >
            <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 py-1.5">
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">{visualName(id)}</span>
              {!isVisualId(id) && <span className="text-[11px] text-muted">Unknown</span>}
              <IconButton
                icon={XIcon}
                label={"Remove " + visualName(id)}
                variant="ghost"
                size="sm"
                iconSize={13}
                disabled={disabled}
                onClick={() => onChange(visuals.filter((other) => other !== id))}
              />
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
