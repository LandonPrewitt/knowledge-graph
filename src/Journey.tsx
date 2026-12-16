import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { SubjectUserState } from "./schema";
import type { GraphModel } from "./engine/graphModel";
import { ChevronLeftIcon } from "./components/icons/chevron-left";
import { ChevronRightIcon } from "./components/icons/chevron-right";
import { CircleCheckIcon } from "./components/icons/circle-check";
import { CornerUpLeftIcon } from "./components/icons/corner-up-left";
import { GraduationCapIcon } from "./components/icons/graduation-cap";
import { RotateCcwIcon } from "./components/icons/rotate-ccw";
import { XIcon } from "./components/icons/x";
import type { AnimatedIcon } from "./components/icons/types";
import { IconButton } from "./components/ui/IconButton";
import { Select, type SelectGroup } from "./components/ui/Select";
import { cn } from "./lib/cn";

const fluid = [0.22, 1, 0.36, 1] as const;

export function useJourney(
  model: GraphModel,
  chosenId: string,
  open: (conceptId: string) => void,
  status: SubjectUserState["journey"],
  write: (patch: Partial<SubjectUserState["journey"]>) => void,
  saved: boolean,
) {
  const [on, toggle] = useState(false);
  const path = model.learningPath;

  if (!path || path.steps.length === 0) {
    return { start: null, nav: null, aside: null, on: false, current: false };
  }

  const { chapters, steps } = path;
  const safePosition =
    status.position >= 0 && status.position < steps.length ? status.position : 0;
  const done = status.completedConceptIds;
  const answers = status.chapterAnswers;

  const step = steps[safePosition];
  const stage = chapters[step.chapterIndex];
  const next = steps[safePosition + 1];
  const last = next?.chapterIndex !== step.chapterIndex;
  const answer = answers[stage.id];
  const current = on && chosenId === step.conceptId;
  const complete = done.length >= steps.length;
  const missing = steps.findIndex((s) => !done.includes(s.conceptId));

  const stepName = (conceptId: string) =>
    model.conceptById.get(conceptId)?.name ?? conceptId;

  function visit(i: number) {
    if (!steps[i]) return;
    toggle(true);
    write({ position: i });
    open(steps[i].conceptId);
  }

  function advance() {
    const updated = done.includes(step.conceptId)
      ? done
      : [...done, step.conceptId];
    const destination = next
      ? safePosition + 1
      : steps.findIndex((s) => !updated.includes(s.conceptId));
    const i = destination < 0 ? safePosition : destination;
    write({ position: i, completedConceptIds: updated });
    if (destination >= 0) open(steps[i].conceptId);
  }

  const pathName = path.title.toLowerCase();
  const start = (
    <IconButton
      icon={on ? XIcon : GraduationCapIcon}
      label={path.title}
      pressed={on}
      variant={on ? "outline" : "solid"}
      tooltip={
        on
          ? "Exit " + pathName
          : complete
            ? "Review " + pathName
            : safePosition || done.length
              ? "Resume " + pathName
              : "Start " + pathName
      }
      onClick={() => (on ? toggle(false) : visit(safePosition))}
      // graph.css tints every span in the map header muted; keep the icon in the button's color.
      className="*:text-inherit"
    />
  );

  // The one forward action the guide offers right now; its icon swaps with a short fade.
  const action: { key: string; icon: AnimatedIcon; label: string; run: () => void } = !current
    ? {
        key: "return",
        icon: CornerUpLeftIcon,
        label: "Return to " + stepName(step.conceptId),
        run: () => visit(safePosition),
      }
    : complete && !next
      ? { key: "review", icon: RotateCcwIcon, label: "Review from start", run: () => visit(0) }
      : next
        ? {
            key: "next",
            icon: ChevronRightIcon,
            label: "Next: " + stepName(next.conceptId),
            run: advance,
          }
        : missing >= 0 && missing !== safePosition
          ? { key: "continue", icon: ChevronRightIcon, label: "Continue unfinished steps", run: advance }
          : { key: "finish", icon: CircleCheckIcon, label: "Finish path", run: advance };

  const stepOptions: SelectGroup[] = chapters.map((ch, i) => ({
    label: i + 1 + " · " + ch.title,
    options: ch.steps.map((t) => {
      const j = steps.indexOf(t);
      const text = j + 1 + ". " + stepName(t.conceptId);
      return {
        value: String(j),
        label: text,
        textValue: text,
        hint: done.includes(t.conceptId) ? (
          <CircleCheckIcon size={13} role="img" aria-label="Completed" className="text-accent" />
        ) : undefined,
      };
    }),
  }));

  const percent = Math.round((done.length / steps.length) * 100);

  const nav = (
    <AnimatePresence initial={false}>
      {on && (
        <motion.div
          key="journey"
          // "journey" stays as a hook: graph.css shortens the map while the guide is open.
          className="journey overflow-hidden"
          role="region"
          aria-label={path.title}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease: fluid }}
        >
          <div className="mb-3.5 flex flex-wrap items-center gap-5 rounded-[14px] border border-line bg-[color-mix(in_srgb,var(--mint)_5%,var(--plane))] px-[22px] py-4 text-base max-[880px]:gap-3">
            <div className="min-w-[180px]">
              <div className="flex items-baseline justify-between gap-4">
                <b className="font-semibold text-accent">
                  {complete
                    ? "Path complete"
                    : "Chapter " + (step.chapterIndex + 1) + " of " + chapters.length}
                </b>
                <span className="text-sm text-muted tabular-nums">
                  {done.length}/{steps.length}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Steps completed"
                aria-valuemin={0}
                aria-valuemax={steps.length}
                aria-valuenow={done.length}
                className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-line"
              >
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-500"
                  style={{ width: percent + "%" }}
                />
              </div>
            </div>
            <Select
              aria-label="Jump to step"
              value={String(safePosition)}
              onChange={(v) => visit(+v)}
              options={stepOptions}
              className="w-72 max-w-full"
            />
            <div className="min-w-[min(270px,100%)] flex-1">
              <strong className="font-semibold">{stage.title}</strong>
              <div className="text-muted">{stage.goal}</div>
              {!saved && (
                <div className="mt-0.5 font-mono text-sm text-warning">
                  Progress lasts for this visit only.
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <IconButton
                icon={ChevronLeftIcon}
                label="Previous step"
                size="lg"
                disabled={!safePosition}
                onClick={() => visit(safePosition - 1)}
              />
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={action.key}
                  className="flex"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.18, ease: fluid }}
                >
                  <IconButton
                    icon={action.icon}
                    label={action.label}
                    variant="solid"
                    size="lg"
                    onClick={action.run}
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const aside = current && last && (stage.check || (complete && !next)) && (
    <div className="my-[22px] border-l-2 border-accent pl-3.5">
      {stage.check && (
        <div className="mt-[18px] border-t border-line pt-3.5">
          <p className="m-0 max-w-none font-serif text-[15px] leading-[1.62] text-ink">
            {stage.check.question}
          </p>
          {stage.check.answers.map((a, i) => {
            const chosen = answer === i;
            const right = i === stage.check!.correctIndex;
            const Mark = right ? CircleCheckIcon : XIcon;
            return (
              <button
                key={i}
                type="button"
                aria-pressed={chosen}
                onClick={() => write({ chapterAnswers: { ...answers, [stage.id]: i } })}
                className={cn(
                  "mt-[9px] flex w-full cursor-pointer items-center gap-3 rounded-card border border-line bg-transparent px-3 py-2.5 text-left font-sans text-base text-ink transition",
                  "hover:border-accent/60 hover:bg-accent/7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  chosen && right && "border-accent bg-accent font-semibold text-on-accent hover:bg-accent",
                  chosen && !right && "border-danger-soft bg-danger-soft/10 font-semibold text-danger-soft hover:border-danger-soft hover:bg-danger-soft/10",
                )}
              >
                <span className="min-w-0 flex-1">{a}</span>
                <AnimatePresence initial={false}>
                  {chosen && (
                    <motion.span
                      key="mark"
                      className="flex"
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={{ duration: 0.2, ease: fluid }}
                    >
                      <Mark size={18} aria-hidden="true" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
          <div aria-live="polite">
            <AnimatePresence initial={false}>
              {answer !== undefined && (
                <motion.div
                  key="reason"
                  className="overflow-hidden"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: fluid }}
                >
                  <p className="m-0 max-w-none pt-3 font-serif text-[15px] leading-[1.62] text-ink">
                    <span className="sr-only">
                      {answer === stage.check.correctIndex ? "Correct. " : "Try again. "}
                    </span>
                    {stage.check.reason}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
      {complete && !next && path.completionPrompt && (
        <p className="mt-3 max-w-none font-serif text-[15px] leading-[1.62] text-ink">
          {path.completionPrompt}
        </p>
      )}
    </div>
  );

  return { start, nav, aside, on, current };
}
