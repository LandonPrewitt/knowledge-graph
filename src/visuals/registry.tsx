/**
 * The visual piece of a node: an interactive figure from catalog.ts, shown in the side
 * panel and, on request, large in a dialog. To add one, give it an id and name in
 * catalog.ts and an entry here.
 */
import { useState, type ReactNode } from "react";

import { Dialog } from "../components/ui/Dialog";
import { visualName, type VisualId } from "./catalog";
import { Intro, type LabId } from "./ml-llm/Guide";
import { Lab, labStart } from "./ml-llm/Lab";
import type { VisualProps, VisualState } from "./types";

type Visual = { start: number[]; render: (props: VisualProps) => ReactNode };

const lab = (id: LabId): Visual => ({
  start: labStart[id],
  render: (props) => <Lab id={id} {...props} />,
});

const visuals: Record<VisualId, Visual> = {
  "next-word-prediction": { start: [0], render: (props) => <Intro {...props} /> },
  pretraining: lab("pretraining"),
  "mixture-of-experts": lab("mixture-of-experts"),
  "fine-tuning": lab("fine-tuning"),
  "learning-from-rewards": lab("learning-from-rewards"),
  distillation: lab("distillation"),
  quantization: lab("quantization"),
  "kv-cache": lab("kv-cache"),
};

// The panel tints --mint with the group color. Visuals plot several series, so they go
// back to the app's own accent to keep every series distinct whatever the group.
const frame =
  "@container/visual font-sans text-[17px] leading-[1.48] text-ink [--mint:var(--brand)] wrap-anywhere";

/** Both views share one state, so opening the large one keeps what the learner set. */
export function NodeVisual({
  id,
  large,
  onCloseLarge,
}: {
  id: VisualId;
  large: boolean;
  onCloseLarge: () => void;
}) {
  const visual = visuals[id];
  const [state, onChange] = useState<VisualState>({ values: visual.start, answer: -1 });
  const view = <div className={frame}>{visual.render({ state, onChange })}</div>;
  return (
    <>
      <div inert={large}>{view}</div>
      <Dialog open={large} onClose={onCloseLarge} title={visualName(id)} className="max-w-[1180px]">
        {view}
      </Dialog>
    </>
  );
}
