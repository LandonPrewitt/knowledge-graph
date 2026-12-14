import { useState } from "react";
import { steps, stages } from "./course";
const storageKey = "kg:ml-llm:beginner-path-v1";
type Status = {
  position: number;
  done: string[];
  answers: Record<number, number>;
};
function read(): Status {
  try {
    const x = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (
      x &&
      Number.isInteger(x.position) &&
      steps[x.position] &&
      Array.isArray(x.done) &&
      x.answers
    )
      return x;
  } catch {}
  return { position: 0, done: [], answers: {} };
}
export function useJourney(chosen: string, open: (s: string) => void) {
  const [status, change] = useState(read),
    [on, toggle] = useState(false),
    [saved, save] = useState(true);
  const { position, done, answers } = status;
  const step = steps[position],
    stage = stages[step.c],
    next = steps[position + 1],
    last = next?.c !== step.c;
  const answer = answers[step.c],
    current = on && chosen === step.name;
  const complete = done.length === steps.length,
    missing = steps.findIndex((s) => !done.includes(s.name));
  function write(patch: Partial<Status>) {
    const x = { ...status, ...patch };
    change(x);
    try {
      localStorage.setItem(storageKey, JSON.stringify(x));
      save(true);
    } catch {
      save(false);
    }
  }
  function visit(i: number) {
    if (!steps[i]) return;
    toggle(true);
    write({ position: i });
    open(steps[i].name);
  }
  function advance() {
    const updated = done.includes(step.name) ? done : [...done, step.name];
    const destination = next
      ? position + 1
      : steps.findIndex((s) => !updated.includes(s.name));
    const i = destination < 0 ? position : destination;
    write({ position: i, done: updated });
    if (destination >= 0) open(steps[i].name);
  }
  const start = (
    <button
      className="begin"
      onClick={() => (on ? toggle(false) : visit(position))}
    >
      {on
        ? "Exit path"
        : complete
          ? "Review path"
          : position || done.length
            ? "Resume beginner path →"
            : "Start beginner path →"}
    </button>
  );
  const nav = on && (
    <div className="journey">
      <div className="trip">
        <div>
          <b>
            {complete
              ? "Path complete"
              : "Chapter " + (step.c + 1) + " of " + stages.length}
          </b>{" "}
          · {done.length}/{steps.length} completed
        </div>
        <progress value={done.length} max={steps.length} />
      </div>
      <label>
        <small>
          Step {position + 1} of {steps.length} · Jump to
        </small>
        <select value={position} onChange={(e) => visit(+e.target.value)}>
          {stages.map((s, i) => (
            <optgroup key={s.title} label={i + 1 + " · " + s.title}>
              {s.steps.map((t) => {
                const j = steps.indexOf(t);
                return (
                  <option key={t.name} value={j}>
                    {done.includes(t.name) ? "✓ " : ""}
                    {j + 1}. {t.name}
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
        <button disabled={!position} onClick={() => visit(position - 1)}>
          ← Previous
        </button>
        {!current ? (
          <button className="begin" onClick={() => visit(position)}>
            Return to {step.name}
          </button>
        ) : complete && !next ? (
          <button className="begin" onClick={() => visit(0)}>
            Review from start
          </button>
        ) : (
          <button className="begin" onClick={advance}>
            {next
              ? "Next · " + next.name + " →"
              : missing >= 0 && missing !== position
                ? "Continue unfinished steps →"
                : "Finish path ✓"}
          </button>
        )}
      </div>
    </div>
  );
  const aside = current && last && (
    <div className="pathNote">
      {last && (
        <div className="recall">
          <p>{stage.question}</p>
          {stage.answers.map((a, i) => (
            <button
              key={i}
              aria-pressed={answer === i}
              onClick={() => write({ answers: { ...answers, [step.c]: i } })}
            >
              {a}
            </button>
          ))}
          {answer !== undefined && (
            <p aria-live="polite">
              <b>{answer === stage.correct ? "Correct. " : "Try again. "}</b>
              {stage.reason}
            </p>
          )}
        </div>
      )}
      {complete && !next && (
        <p>
          You’ve visited all {steps.length} concepts. Try explaining how an
          email classifier and a language model both learn from predictions,
          then use the map to check your explanation.
        </p>
      )}
    </div>
  );
  return { start, nav, aside, on, current };
}
