import { useState } from "react";
import type { SubjectUserState } from "./schema";
import type { GraphModel } from "./engine/graphModel";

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

  const start = (
    <button
      className="begin"
      onClick={() => (on ? toggle(false) : visit(safePosition))}
    >
      {on
        ? "Exit path"
        : complete
          ? "Review path"
          : safePosition || done.length
            ? `Resume ${path.title.toLowerCase()} →`
            : `Start ${path.title.toLowerCase()} →`}
    </button>
  );

  const nav = on && (
    <div className="journey">
      <div className="trip">
        <div>
          <b>
            {complete
              ? "Path complete"
              : "Chapter " + (step.chapterIndex + 1) + " of " + chapters.length}
          </b>{" "}
          · {done.length}/{steps.length} completed
        </div>
        <progress value={done.length} max={steps.length} />
      </div>
      <label>
        <small>
          Step {safePosition + 1} of {steps.length} · Jump to
        </small>
        <select value={safePosition} onChange={(e) => visit(+e.target.value)}>
          {chapters.map((ch, i) => (
            <optgroup key={ch.id} label={i + 1 + " · " + ch.title}>
              {ch.steps.map((t) => {
                const j = steps.indexOf(t);
                const label = stepName(t.conceptId);
                return (
                  <option key={t.conceptId} value={j}>
                    {done.includes(t.conceptId) ? "✓ " : ""}
                    {j + 1}. {label}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="tripGoal">
        <strong>{stage.title}</strong>
        <div>{stage.goal}</div>
        {!saved && (
          <small>Storage unavailable. Progress lasts for this visit.</small>
        )}
      </div>
      <div className="tripBtns">
        <button disabled={!safePosition} onClick={() => visit(safePosition - 1)}>
          ← Previous
        </button>
        {!current ? (
          <button className="begin" onClick={() => visit(safePosition)}>
            Return to {stepName(step.conceptId)}
          </button>
        ) : complete && !next ? (
          <button className="begin" onClick={() => visit(0)}>
            Review from start
          </button>
        ) : (
          <button className="begin" onClick={advance}>
            {next
              ? "Next · " + stepName(next.conceptId) + " →"
              : missing >= 0 && missing !== safePosition
                ? "Continue unfinished steps →"
                : "Finish path ✓"}
          </button>
        )}
      </div>
    </div>
  );

  const aside = current && last && (stage.check || (complete && !next)) && (
    <div className="pathNote">
      {stage.check && (
        <div className="recall">
          <p>{stage.check.question}</p>
          {stage.check.answers.map((a, i) => (
            <button
              key={i}
              aria-pressed={answer === i}
              onClick={() =>
                write({ chapterAnswers: { ...answers, [stage.id]: i } })
              }
            >
              {a}
            </button>
          ))}
          {answer !== undefined && (
            <p aria-live="polite">
              <b>
                {answer === stage.check.correctIndex
                  ? "Correct. "
                  : "Try again. "}
              </b>
              {stage.check.reason}
            </p>
          )}
        </div>
      )}
      {complete && !next && path.completionPrompt && (
        <p>{path.completionPrompt}</p>
      )}
    </div>
  );

  return { start, nav, aside, on, current };
}
