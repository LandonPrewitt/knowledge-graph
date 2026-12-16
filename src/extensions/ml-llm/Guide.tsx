import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { ArrowRightIcon } from "../../components/icons/arrow-right";
import { CircleHelpIcon } from "../../components/icons/circle-help";
import { PlayIcon } from "../../components/icons/play";
import { RotateCcwIcon } from "../../components/icons/rotate-ccw";
import { IconButton } from "../../components/ui/IconButton";
import { cn } from "../../lib/cn";
import { Legend } from "./controls";
import {
  bar,
  barFill,
  barRow,
  bars,
  barValue,
  caption,
  card,
  challenge,
  eyebrow,
  footerRow,
  lead,
  metric,
  notes,
  noteHeading,
  noteText,
  page,
  plot,
  side,
  sideHeading,
  title,
} from "./styles";

export const path = [6, 5, 2, 4, 3, 1, 0];
export const lessons = [
  {
    goal: "How can a model keep up with a long chat?",
    why: "Imagine asking about a detail from page one of a long book. Each new word can depend on earlier pages. Repeating all the earlier work would make each reply more expensive.",
    how: "Attention lets a model look back at earlier text. For each token it saves a key (what to match) and a value (information to use). This temporary store is the KV cache. It grows with the conversation and can be cleared without erasing learned skills.",
    guide:
      "Double the tokens in one chat. The purple stack doubles while the green model weights stay fixed. GiB measures memory. A sequence is one chat, and a head is one way of looking back. Sharing heads or storing fewer bits per number saves space.",
    check:
      "If you clear a chat’s KV cache, what must be rebuilt to continue that chat?",
    answers: [
      "The model’s learned weights",
      "The saved work for earlier tokens",
    ],
    correct: 1,
    reason:
      "The text can be processed again with the same trained model. The cache belongs to the current input.",
  },
  {
    goal: "Can a large model fit on a smaller device?",
    why: "A laptop might have enough memory for a smaller copy of a model. One way to shrink it is to write each learned number with fewer bits, the 0s and 1s a computer stores.",
    how: "Quantization is like recording 3.14159 as 3.14. The stored number is close, but a little information is lost. A 4-bit code has only 16 possible patterns, so many weights must share a value.",
    guide:
      "Start at 8 bits, then choose 4 and 2. The dots show the stored approximations. Watch how far they move from the original line. GB means billions of bytes, and each byte holds 8 bits.",
    check: "What changes when you move from 8 bits to 4 for the same weights?",
    answers: ["Raw storage halves", "Half the weights disappear"],
    correct: 0,
    reason:
      "Each number takes half as many bits. There are still just as many numbers. Test real tasks to see whether rounding hurts quality.",
  },
  {
    goal: "How do you teach a model to be a tutor?",
    why: "A general model might answer “12” when a student needs a hint. You can show it examples like “What is 3 × 4?” → “Try adding four three times.” This teaches a response style without starting over.",
    how: "Fine-tuning continues training on selected examples. In low-rank adaptation (LoRA), the old weights stay fixed. Two smaller tables of numbers learn a change to one large table, called a matrix. These extra tables form an adapter.",
    guide:
      "Increase rank, the number of independent directions the adapter can use. The two smaller tables grow. The percentage compares the numbers you train with those in the original table. Precision changes how much memory the frozen table takes.",
    check:
      "What would you save to switch between a tutor and a copy editor using the same frozen model?",
    answers: [
      "Two entire training runs from scratch",
      "A different adapter for each task",
    ],
    correct: 1,
    reason:
      "Each adapter stores a learned change to the same base weights. The base must remain compatible with both.",
  },
  {
    goal: "Can a small model learn from a larger one?",
    why: "Suppose a strong tutor is too expensive to run for every student. You can train a smaller student model to imitate it. This transfer is called distillation.",
    how: "For “The sky is …” the teacher may favor “blue” but also consider “clear.” Learning the full set of chances tells the student more than seeing just the winning word. Another approach trains on complete answers written by the teacher.",
    guide:
      "Move the student closer to the teacher. The lower bars approach the upper bars. The gap score (KL divergence, measured in nats) reaches zero when the chances match. Higher temperature makes the choices more evenly spread.",
    check:
      "If the student picks the same top word, has it matched all the teacher’s probabilities?",
    answers: [
      "It can still disagree on other words",
      "Yes, the top choice is enough",
    ],
    correct: 0,
    reason:
      "Two models could both choose blue, even if one gives it a 51% chance and the other gives it 99%.",
  },
  {
    goal: "Can a model learn from getting answers right?",
    why: "For a math problem you may know the answer without having a perfect worked example. Let the model try several times and use a checker to reward correct results. This is one kind of reinforcement learning (RL).",
    how: "For 3 × 4, give attempts ending in 12 a score of 1 and others 0. One method called GRPO compares each attempt with its group. An above-average score encourages that answer pattern. A below-average score discourages it.",
    guide:
      "Change how many attempts pass the check. Advantage measures how much better or worse an attempt did than its peers. Look at one correct attempt, then six. A tie leaves no winner to favor.",
    check: "Which group gives this comparison a useful signal?",
    answers: ["Six identical scores", "Two passes and four misses"],
    correct: 1,
    reason:
      "Mixed scores distinguish attempts. This only helps if the checker actually rewards what you want the model to learn.",
  },
  {
    goal: "Does every word need the whole model?",
    why: "A large model can store many patterns. Using every part for every token costs time and energy. A mixture of experts (MoE) can keep many parts available while using only a few per token.",
    how: "An expert is a block of learned calculations. A smaller learned component called a router scores each block. The highest scores decide which blocks handle the current token. Experts can share skills and rarely map neatly onto school subjects.",
    guide:
      "Choose a different token and watch the highlighted blocks change. Then raise the number of experts used. Each block here holds one billion (1B) parameters. The first number shows how many are used for this token.",
    check:
      "With two active experts out of eight, how many experts must the system keep available?",
    answers: ["All eight", "Only the two active now"],
    correct: 0,
    reason:
      "The next token may need different experts. Selective use saves calculations while the remaining weights still need storage.",
  },
  {
    goal: "How much work does learning take?",
    why: "To build a general language model, repeat the prediction exercise across books, articles, code and other text. This first broad learning phase is called pretraining.",
    how: "A parameter is an adjustable number inside the model. Most are called weights. More parameters give the model more room to represent patterns. Training tokens count how much text it practices on, including repeats.",
    guide:
      "Double the amount of practice text from 2 to 4 trillion tokens. Compare the purple stack with the fixed green example. FLOPs count arithmetic operations. Z means 10²¹ and Y means 10²⁴, so 1 YFLOP equals 1,000 ZFLOP.",
    check:
      "With the same model, what happens to the estimated work if you double the training text?",
    answers: ["It stays the same", "It roughly doubles"],
    correct: 1,
    reason:
      "Each extra token requires another prediction and learning calculation. Twice the work does not guarantee twice the ability.",
  },
];
const fluid = [0.22, 1, 0.36, 1] as const;

/** A short multiple-choice question with an animated explanation once answered. */
export function Check({ id }: { id: number }) {
  const [answer, pick] = useState(-1),
    l = lessons[id];
  return (
    <div className="mt-2">
      <h3 className={sideHeading + " flex items-start gap-3"}>
        <CircleHelpIcon size={26} aria-hidden="true" className="mt-1 text-accent" />
        <span>
          <span className="sr-only">Check your understanding: </span>
          {l.check}
        </span>
      </h3>
      <div className="mt-3.5 flex flex-wrap gap-2.5">
        {l.answers.map((a, i) => (
          <button
            key={a}
            type="button"
            aria-pressed={answer === i}
            onClick={() => pick(i)}
            className={cn(
              "cursor-pointer rounded-control border px-[18px] py-3 text-left font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              answer === i
                ? "border-accent bg-accent text-on-accent"
                : "border-line hover:bg-accent/7 hover:text-accent",
            )}
          >
            {a}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {answer >= 0 && (
          <motion.div
            key="feedback"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: fluid }}
            className="overflow-hidden"
          >
            <motion.p
              key={answer}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: fluid }}
              aria-live="polite"
              className={lead}
            >
              <b className="font-semibold text-accent">
                {answer === l.correct ? "Exactly. " : "Think about it this way. "}
              </b>
              {l.reason}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
const words = ["blue", "clear", "gray", "wide"];
const targets = [0, 1, 0, 2, 0, 1, 0, 0];
function probabilities(weights: number[]) {
  const exp = weights.map((x) => Math.exp(x)),
    sum = exp.reduce((a, b) => a + b, 0);
  return exp.map((x) => x / sum);
}
export function Intro({ start }: { start: () => void }) {
  const [step, advance] = useState(0);
  let w = words.map(() => 0);
  for (const target of targets.slice(0, step)) {
    const p = probabilities(w);
    w = w.map((x, i) => x + 0.8 * (Number(i === target) - p[i]));
  }
  const chances = probabilities(w),
    finished = step === targets.length,
    last = step ? targets[step - 1] : -1;
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: fluid }}
      className={page}
    >
      <div className={eyebrow + " mb-3 text-accent"}>One prediction at a time</div>
      <h1 className={title}>How does a language model learn?</h1>
      <p className={lead}>
        A large language model (LLM) is a program that learns patterns in text.
        Its basic job is to predict what might come next. Repeating that simple
        step can produce a sentence, an explanation or a whole page of code.
      </p>
      <article className={card}>
        <div className={plot}>
          <div className={eyebrow}>A tiny model with four possible endings</div>
          <h2 className={metric}>
            The sky is{" "}
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={step ? words[last] + step : "blank"}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18, ease: fluid }}
                className="inline-block text-secondary"
              >
                {step ? words[last] : "…"}
              </motion.span>
            </AnimatePresence>
          </h2>
          <div className={bars(true)} aria-live="polite">
            {words.map((word, i) => (
              <div key={word} className={barRow}>
                <span>{word}</span>
                <div className={bar}>
                  <i
                    className={barFill(true)}
                    style={{
                      background: last === i ? "var(--iris)" : "var(--mint)",
                      width: chances[i] * 100 + "%",
                    }}
                  />
                  <small className={barValue}>{(100 * chances[i]).toFixed(1)}%</small>
                </div>
              </div>
            ))}
          </div>
          <footer
            className={cn(
              caption,
              "min-h-[21px] transition-opacity duration-300",
              step ? "opacity-100" : "opacity-0",
            )}
            aria-hidden={!step}
          >
            <Legend items={[{ color: "var(--iris)", label: "Last example" }]} />
          </footer>
        </div>
        <aside className={side}>
          <div className="flex items-center justify-between gap-4">
            <ol
              aria-label={"Practice " + step + " of " + targets.length}
              className="flex flex-wrap gap-1.5"
            >
              {targets.map((t, i) => (
                <li
                  key={i}
                  className={cn(
                    "rounded-md border px-1.5 py-0.5 font-mono text-xs transition-colors duration-300",
                    i === step - 1
                      ? "border-secondary bg-secondary text-on-accent"
                      : i < step
                        ? "border-accent/40 bg-accent/12 text-accent"
                        : "border-line text-muted",
                  )}
                >
                  {words[t]}
                </li>
              ))}
            </ol>
            <IconButton
              icon={RotateCcwIcon}
              label="Reset"
              variant="ghost"
              disabled={!step}
              onClick={() => advance(0)}
            />
          </div>
          <div className="flex items-center justify-between gap-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={finished ? "done" : step}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18, ease: fluid }}
              >
                <h3 className={sideHeading}>
                  {finished
                    ? "Now it prefers “blue.”"
                    : "Next example: “The sky is " + words[targets[step]] + ".”"}
                </h3>
                {finished && (
                  <p className="mt-2">
                    Blue appeared five times. The model learned a preference, but
                    other endings are still possible.
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
            <IconButton
              icon={finished ? ArrowRightIcon : PlayIcon}
              label={finished ? "Explore pretraining" : "Learn from this example"}
              variant="solid"
              size="lg"
              className="size-12"
              iconSize={22}
              onClick={() => (finished ? start() : advance(step + 1))}
            />
          </div>
          <div className={challenge()}>
            <strong className="mb-1 block font-semibold text-secondary">
              What actually changed?
            </strong>
            Each ending has an adjustable number called a weight. Training nudges
            those numbers so the observed ending becomes more likely. This demo
            really updates four weights.
          </div>
        </aside>
      </article>
      <div className={notes}>
        <div>
          <h3 className={noteHeading}>Training means learning</h3>
          <p className={noteText}>
            Text is split into pieces called tokens. A token might be a word,
            part of a word or punctuation. Real models use many layers of
            calculations to predict a token from the text before it.
          </p>
        </div>
        <div>
          <h3 className={noteHeading}>Inference means using what was learned</h3>
          <p className={noteText}>
            When you ask a question, the model uses its weights to choose a
            token, adds it to the text, then repeats. An ordinary reply leaves
            the weights unchanged.
          </p>
        </div>
      </div>
      <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-7 border-t border-line pt-[26px]">
        {[
          [
            "1 · Build a foundation",
            "Pretraining teaches broad patterns. An architecture choice like a mixture of experts determines which parts do the work.",
          ],
          [
            "2 · Shape the behavior",
            "Fine-tuning shows what good answers look like. Rewards tell the model which attempts worked. Distillation lets a smaller model learn from a stronger one.",
          ],
          [
            "3 · Run it efficiently",
            "Quantization shrinks the numbers stored on your device. A KV cache saves work as a conversation grows.",
          ],
        ].map(([h, p]) => (
          <div key={h}>
            <h3 className={noteHeading}>{h}</h3>
            <p className={noteText}>{p}</p>
          </div>
        ))}
      </div>
      <div className={footerRow + " justify-end"}>
        <IconButton
          icon={ArrowRightIcon}
          label="Explore pretraining"
          variant="solid"
          size="lg"
          onClick={start}
        />
      </div>
    </motion.section>
  );
}
