import type { Dispatch, SetStateAction } from "react";

/** What the learner has set so far: the control values, and the picked answer (-1 for none). */
export type VisualState = { values: number[]; answer: number };

export type VisualProps = {
  state: VisualState;
  onChange: Dispatch<SetStateAction<VisualState>>;
};
