// Tailwind class sets shared by the ML/LLM lab views (Lab.tsx and Guide.tsx), so
// both pages keep one look. Breakpoints match the old lab.css (1200px and 900px).

/** Page root: base type and an entrance fade when a lesson opens. */
export const page = "font-sans text-[17px] leading-[1.48] text-ink";

/** Small uppercase mono label above a block. */
export const eyebrow = "font-mono text-sm uppercase tracking-[0.12em] text-muted";

export const title =
  "text-[clamp(36px,3.3vw,62px)] leading-[1.1] font-semibold tracking-[-0.045em]";

export const lead = "mt-3 max-w-[900px] text-[19px] text-muted";

/** The two-pane lab card: figure on the left, controls on the right. */
export const card =
  "my-8 grid grid-cols-[1.9fr_1fr] overflow-hidden rounded-[20px] border border-line bg-surface max-[1200px]:grid-cols-[1.45fr_1fr] max-[900px]:grid-cols-1";

const pane = "flex min-w-0 flex-col px-[38px] py-8 max-[1200px]:p-6 max-[900px]:p-[18px]";

export const plot =
  pane +
  " bg-[radial-gradient(color-mix(in_srgb,var(--muted)_16%,transparent)_1px,transparent_1px)] bg-[length:20px_20px]";

export const side =
  pane + " gap-[26px] border-l border-line max-[900px]:border-t max-[900px]:border-l-0";

export const metric =
  "mt-[7px] text-[44px] leading-[1.1] font-semibold tracking-[-0.045em] tabular-nums max-[900px]:text-[32px]";

export const caption = "font-mono text-sm text-muted text-center";

export const sideHeading = "text-[23px] leading-[1.35] font-semibold";

/** Two explanation columns. */
export const notes = "grid grid-cols-2 gap-[6%] max-[900px]:grid-cols-1 max-[900px]:gap-[15px]";
export const noteHeading = "font-semibold text-accent";
export const noteText = "mt-1.5 max-w-[900px] text-[17px] text-muted";

/** Footer row of links and the next-step button. */
export const footerRow = "mt-7 flex flex-wrap items-center gap-4 border-t border-line pt-5";

export const link =
  "inline-flex items-center gap-1.5 rounded-md text-base text-accent transition-colors hover:bg-accent/7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Horizontal probability/score bars. `big` is the roomier version used directly in a plot. */
export const bars = (big = false) =>
  big
    ? "my-auto grid gap-[30px] px-[5%] py-6 max-[900px]:px-0 max-[900px]:py-7"
    : "grid gap-[22px] px-[5%] py-6 max-[900px]:px-0 max-[900px]:py-[15px]";
export const barRow = "grid grid-cols-[66px_1fr] items-center";
export const bar = "grid grid-cols-[1fr_90px] items-center gap-3";
export const barFill = (big = false) =>
  (big ? "h-[22px]" : "h-3.5") +
  " rounded-[3px] transition-[width,background-color] duration-300 motion-reduce:transition-none";
export const barValue = "font-mono text-sm tabular-nums";

/** The "try it" goal box at the bottom of the controls. */
export const challenge = (done = false) =>
  "mt-auto border-l-3 px-[18px] py-3 text-base transition-colors duration-300 " +
  (done ? "border-accent bg-accent/8" : "border-secondary bg-secondary/8");
