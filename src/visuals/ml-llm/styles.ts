// Tailwind class sets shared by the ML/LLM visuals (Lab.tsx and Guide.tsx), so they
// keep one look. Sizes follow the "visual" container that registry.tsx wraps around
// every visual, so the same markup suits the narrow side panel and the large dialog.

/** Small uppercase mono label above a block. */
export const eyebrow =
  "font-mono text-sm uppercase tracking-[0.12em] text-muted @max-[640px]/visual:text-xs @max-[640px]/visual:tracking-[0.08em]";

export const title =
  "text-[clamp(22px,4.6cqi,44px)] leading-[1.15] font-semibold tracking-[-0.03em]";

export const lead =
  "mt-3 max-w-[900px] text-[19px] text-muted @max-[640px]/visual:mt-2 @max-[640px]/visual:text-[15px]";

/** The two-pane card: figure on the left, controls on the right; stacked when narrow. */
export const card =
  "my-8 grid grid-cols-[1.45fr_1fr] overflow-hidden rounded-[20px] border border-line bg-surface @max-[900px]/visual:grid-cols-1 @max-[640px]/visual:my-5 @max-[640px]/visual:rounded-card";

const pane = "flex min-w-0 flex-col p-6 @max-[640px]/visual:p-3.5";

export const plot =
  pane +
  " bg-[radial-gradient(color-mix(in_srgb,var(--muted)_16%,transparent)_1px,transparent_1px)] bg-[length:20px_20px]";

export const side =
  pane +
  " gap-[26px] border-l border-line @max-[900px]/visual:border-t @max-[900px]/visual:border-l-0 @max-[640px]/visual:gap-5";

export const metric =
  "mt-[7px] text-[44px] leading-[1.1] font-semibold tracking-[-0.045em] tabular-nums @max-[900px]/visual:text-[32px] @max-[640px]/visual:text-[26px]";

export const caption = "font-mono text-sm text-muted text-center @max-[640px]/visual:text-xs";

export const sideHeading =
  "text-[23px] leading-[1.35] font-semibold @max-[640px]/visual:text-[17px]";

/** Two explanation columns. */
export const notes =
  "grid grid-cols-2 gap-[6%] @max-[900px]/visual:grid-cols-1 @max-[900px]/visual:gap-[15px]";
export const noteHeading = "font-semibold text-accent";
export const noteText =
  "mt-1.5 max-w-[900px] text-[17px] text-muted @max-[640px]/visual:mt-1 @max-[640px]/visual:text-[15px]";

/** Footer row of source links. */
export const footerRow =
  "mt-7 flex flex-wrap items-center gap-4 border-t border-line pt-5 @max-[640px]/visual:mt-5 @max-[640px]/visual:pt-4";

export const link =
  "inline-flex items-center gap-1.5 rounded-md text-base text-accent transition-colors hover:bg-accent/7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent @max-[640px]/visual:text-sm";

/** Horizontal probability/score bars. `big` is the roomier version used directly in a plot. */
export const bars = (big = false) =>
  big
    ? "my-auto grid gap-[30px] px-[5%] py-6 @max-[640px]/visual:gap-4 @max-[640px]/visual:px-0 @max-[640px]/visual:py-5"
    : "grid gap-[22px] px-[5%] py-6 @max-[640px]/visual:gap-4 @max-[640px]/visual:px-0 @max-[640px]/visual:py-4";
export const barRow = "grid grid-cols-[66px_1fr] items-center @max-[640px]/visual:grid-cols-[48px_1fr]";
export const bar =
  "grid grid-cols-[1fr_90px] items-center gap-3 @max-[640px]/visual:grid-cols-[1fr_52px] @max-[640px]/visual:gap-2";
export const barFill = (big = false) =>
  (big ? "h-[22px]" : "h-3.5") +
  " rounded-[3px] transition-[width,background-color] duration-300 motion-reduce:transition-none";
export const barValue = "font-mono text-sm tabular-nums @max-[640px]/visual:text-xs";

/** The "try it" goal box at the bottom of the controls. */
export const challenge = (done = false) =>
  "mt-auto border-l-3 px-[18px] py-3 text-base transition-colors duration-300 @max-[640px]/visual:px-3 @max-[640px]/visual:text-sm " +
  (done ? "border-accent bg-accent/8" : "border-secondary bg-secondary/8");
