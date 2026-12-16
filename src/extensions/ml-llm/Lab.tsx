import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ArrowRightIcon } from "../../components/icons/arrow-right";
import { CheckIcon } from "../../components/icons/check";
import { CircleCheckIcon } from "../../components/icons/circle-check";
import { ExternalLinkIcon } from "../../components/icons/external-link";
import { HomeIcon } from "../../components/icons/home";
import { RotateCcwIcon } from "../../components/icons/rotate-ccw";
import { SparklesIcon } from "../../components/icons/sparkles";
import type { AnimatedIconHandle } from "../../components/icons/types";
import { XIcon } from "../../components/icons/x";
import { Disclosure } from "../../components/ui/Disclosure";
import { IconButton } from "../../components/ui/IconButton";
import { cn } from "../../lib/cn";
import { Legend, Segmented, Slider } from "./controls";
import { Intro, Check, path, lessons } from "./Guide";
import { useTween } from "./useTween";
import {
  bar,
  barFill,
  barRow,
  bars as barsClass,
  barValue,
  caption,
  card,
  challenge,
  eyebrow,
  footerRow,
  lead,
  link,
  metric,
  notes,
  noteHeading,
  noteText,
  page,
  plot,
  side,
  title,
} from "./styles";

const topics = [
  [
    "KV cache",
    "Each generated token leaves keys and values in memory. Reusing them saves computation, but every live sequence adds to the cache.",
    "Grouped-query attention",
    "2305.13245",
  ],
  [
    "Quantization",
    "Store a smaller integer for each weight and multiply by a scale to recover an approximation. Fewer bits leave wider gaps between representable values.",
    "QLoRA and 4-bit weights",
    "2305.14314",
  ],
  [
    "Fine-tuning",
    "Supervised fine-tuning trains on example responses. Low-rank adaptation (LoRA) freezes the original matrix and learns a correction through two smaller matrices.",
    "QLoRA",
    "2305.14314",
  ],
  [
    "Distillation",
    "A teacher assigns probability to many possible next tokens. A smaller model can learn those relative preferences, even among answers that rarely win.",
    "Knowledge distillation",
    "1503.02531",
  ],
  [
    "Learning from rewards",
    "Group Relative Policy Optimization (GRPO) samples several answers to one problem. A verifier scores them, then each answer is compared with its group.",
    "DeepSeek-R1",
    "2501.12948",
  ],
  [
    "Experts",
    "A router scores specialist feed-forward networks for each token. Only the highest-ranked routed experts run, while the rest remain available for other tokens.",
    "DeepSeek-V3",
    "2412.19437",
  ],
  [
    "Pretraining",
    "A dense decoder predicts the next token, measures its error and backpropagates gradients. Optimizer steps adjust the weights across many batches.",
    "Compute-optimal training",
    "2203.15556",
  ],
];
const defaults = [
  [15, 1, 8, 16],
  [8, 8],
  [32, 16],
  [1, 0],
  [3],
  [2, 0],
  [8, 2],
];
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const fmt = (x: number) => +x.toFixed(3) + "";
const pct = (x: number) => fmt(x * 100) + "%";
// Data-visualization series colors: the theme's accent, secondary and warning tokens.
const colors = ["var(--mint)", "var(--iris)", "var(--gold)"];
const fluid = [0.22, 1, 0.36, 1] as const;

function Towers({
  values,
  names,
  unit,
}: {
  values: number[];
  names: string[];
  unit: string;
}) {
  // Heights and the shared scale glide between settings instead of jumping.
  const shown = useTween([...values, Math.max(16, ...values)], 500, true);
  const max = shown[values.length] || 1;
  return (
    <div>
      <svg
        viewBox="0 0 720 320"
        role="img"
        className="max-h-[418px] w-full"
        aria-label={values
          .map((v, i) => names[i] + " " + fmt(v) + unit)
          .join(", ")}
      >
        {values.map((_, i) => {
          const h = (210 * shown[i]) / max,
            c = colors[i];
          return (
            <g
              key={i}
              transform={"translate(" + (195 + 330 * i) + " 268)"}
              fill={c}
            >
              <path d="M-119 0L0 -47L119 0L0 47Z" opacity=".2" />
              {seq(Math.ceil(h / 13)).map((j) => {
                const y = -13 * j,
                  d = Math.min(h + y, 12);
                return (
                  <g
                    key={j}
                    transform={"translate(0 " + y + ")"}
                    stroke="var(--plane)"
                    strokeWidth="1"
                  >
                    <path
                      d={`M-112 0l112 44v-${d}l-112 -44Z`}
                      fillOpacity=".82"
                    />
                    <path
                      d={`M112 0l-112 44v-${d}l112 -44Z`}
                      fillOpacity=".54"
                    />
                    <g transform={"translate(0 " + -d + ")"}>
                      <path d="M-112 0L0 -44L112 0L0 44Z" />
                      {seq(7).map((k) => (
                        <path
                          key={k}
                          d={`M${-98 + k * 14} ${-5.5 * (k + 1)}l112 44M${98 - k * 14} ${-5.5 * (k + 1)}l-112 44`}
                          opacity=".28"
                        />
                      ))}
                    </g>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="flex justify-around font-semibold tabular-nums">
        {values.map((v, i) => (
          <span key={i} style={{ color: colors[i] }}>
            {names[i]} · {fmt(v)} {unit}
          </span>
        ))}
      </div>
    </div>
  );
}

function WeightPlot({ x, y }: { x: number[]; y: number[] }) {
  // The rounded dots slide to their new levels when the bit width changes.
  const shown = useTween(y, 450);
  return (
    <svg
      viewBox="0 0 720 330"
      role="img"
      className="max-h-[418px] w-full"
      aria-label="Original and rounded weights by index"
    >
      {[-1, -0.5, 0, 0.5, 1].map((t) => (
        <g key={t}>
          <text x="8" y={165 - t * 140 + 5} fill="currentColor">
            {t}
          </text>
          <path
            d={"M55 " + (165 - t * 140) + "h646"}
            stroke="currentColor"
            opacity=".18"
          />
        </g>
      ))}
      {[x, shown].map((l, j) => (
        <polyline
          key={j}
          points={l.map((t, i) => 57 + i * 16 + "," + (165 - t * 140)).join(" ")}
          stroke={colors[j]}
          strokeWidth="3"
          fill="none"
          strokeDasharray={j ? "6 4" : ""}
        />
      ))}
      {shown.map((t, i) => (
        <circle key={i} cx={57 + i * 16} cy={165 - t * 140} r="4" fill={colors[1]} />
      ))}
    </svg>
  );
}

function experiment(
  id: number,
  v: number[],
  set: (i: number, n: number) => void,
) {
  const [a, b, c, d] = v;
  const choices = (
    i: number,
    name: string,
    options: number[],
    labels = options.map(String),
  ) => (
    <Segmented
      label={name}
      value={v[i]}
      options={options}
      labels={labels}
      onChange={(n) => set(i, n)}
    />
  );
  const range = (
    i: number,
    name: string,
    min: number,
    max: number,
    label: string,
    step = 1,
  ) => (
    <Slider
      label={name}
      value={v[i]}
      min={min}
      max={max}
      step={step}
      valueText={label}
      onChange={(n) => set(i, n)}
    />
  );
  const bars = (
    names: ReactNode[],
    x: number[],
    y?: number[],
    unit = (z: number) => pct(z),
  ) => (
    <div className={barsClass()}>
      {x.map((z, i) => (
        <div key={i} className={barRow}>
          <span className="inline-flex items-center gap-1">{names[i]}</span>
          <div>
            {[z, ...(y ? [y[i]] : [])].map((t, j) => (
              <div className={bar} key={j}>
                <i
                  className={barFill()}
                  style={{
                    width: Math.abs(t) * 100 + "%",
                    background: colors[t < 0 ? 2 : j],
                  }}
                />
                <small className={barValue}>{unit(t)}</small>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  if (id === 0) {
    const tokens = 2 ** a,
      cache = (2 * 32 * c * 128 * tokens * b * d) / 8 / 2 ** 30,
      weights = (8e9 * 2) / 2 ** 30;
    return {
      title: "Memory footprint",
      metric: fmt(weights + cache) + " GiB",
      fig: (
        <Towers
          values={[weights, cache]}
          names={["Weights", "KV cache"]}
          unit="GiB"
        />
      ),
      controls: (
        <>
          {range(0, "Tokens per chat", 10, 18, tokens.toLocaleString("en-US"))}
          {choices(1, "Simultaneous chats", [1, 2, 4, 8])}
          {choices(
            2,
            "KV heads per layer",
            [1, 8, 32],
            ["1 shared", "8 groups", "32 separate"],
          )}
          {choices(
            3,
            "Cache precision",
            [4, 8, 16],
            ["4 bit", "8 bit", "16 bit"],
          )}
        </>
      ),
      caption:
        "8B model · 16-bit weights · 32 layers · 32 query heads · head size 128",
      tryIt: "Keep the total below 24 GiB at 65,536 tokens with two chats.",
      success: tokens >= 65536 && b >= 2 && weights + cache < 24,
      math: "Cache bytes = 2 (keys and values) × layers × KV heads × head size × tokens × sequences × bits ÷ 8. The stacks share a scale. This excludes runtime buffers, metadata and shared prefixes.",
      note: "Grouped-query attention (GQA) shares each KV head across several query heads. Multi-query attention (MQA) shares one across all queries. These are architecture choices. Cache precision can change at inference. TurboQuant explores rotating vectors before compression.",
      extra: [
        "TurboQuant",
        "https://research.google/blog/turboquant-redefining-ai-efficiency-with-extreme-compression/",
      ],
    };
  }
  if (id === 1) {
    const x = seq(41).map(
        (i) => 0.62 * Math.sin(i * 0.37) + 0.27 * Math.sin(i * 1.3),
      ),
      m = 2 ** (a - 1) - 1,
      y = x.map((t) => Math.round(t * m) / m);
    const err = x.reduce((s, t, i) => s + Math.abs(t - y[i]), 0) / x.length;
    return {
      title: "Raw weight storage",
      metric: fmt((a * b) / 8) + " GB",
      controls: (
        <>
          {choices(0, "Bits per weight", [2, 3, 4, 8, 16])}
          {choices(1, "Parameters (billions)", [3, 8, 32, 70])}
        </>
      ),
      fig: <WeightPlot x={x} y={y} />,
      caption: (
        <>
          <Legend
            items={[
              { color: colors[0], label: "Original", mark: "line" },
              { color: colors[1], label: "Rounded", mark: "dot" },
            ]}
          />
          <span>Average rounding error {err.toFixed(5)}</span>
        </>
      ),
      tryIt: "Fit 8 billion weights into 4 GB with average error below 0.05.",
      success: b === 8 && a <= 4 && err < 0.05,
      math: "Raw GB = billions of parameters × bits ÷ 8. The plot rounds 41 toy weights to the nearest multiple of 1 ÷ (2ᵇ⁻¹ − 1). The symmetric grid leaves one code unused. Packing and scale overhead are omitted.",
      note: "Post-training quantization rounds an existing model. Quantization-aware training simulates rounding while learning so the model can adapt. Error on these sample weights cannot predict benchmark accuracy.",
    };
  }
  if (id === 2) {
    const n = 4096,
      r = 2 * n * a;
    return {
      title: "Trainable share of one matrix",
      metric: pct(r / (n * n)),
      controls: (
        <>
          {choices(0, "Adapter rank", [4, 8, 16, 32, 64, 128])}
          {choices(
            1,
            "Frozen base precision",
            [4, 8, 16],
            ["4 bit", "8 bit", "16 bit"],
          )}
        </>
      ),
      fig: (
        <div className="flex flex-wrap items-center justify-center gap-[22px] text-center max-[900px]:[zoom:0.72]">
          {["Frozen W", "B", "A"].map((s, i) => (
            <div
              key={s}
              className="flex flex-wrap items-center justify-center gap-[22px]"
            >
              {i > 0 && <b className="font-semibold">{i === 1 ? "+" : "×"}</b>}
              <div>
                <i
                  className="mx-auto my-3 block bg-[linear-gradient(#1114_1px,transparent_1px),linear-gradient(90deg,#1114_1px,transparent_1px)] bg-[length:10px_10px] transition-[width,height] duration-300 ease-fluid motion-reduce:transition-none"
                  style={{
                    width: i === 1 ? 8 + a * 0.6 : 150,
                    height: i === 2 ? 8 + a * 0.6 : 150,
                    backgroundColor: colors[i],
                  }}
                />
                {s}
                <small className="block font-mono text-sm">
                  {i === 0
                    ? "4096 × 4096"
                    : i === 1
                      ? "4096 × " + a
                      : a + " × 4096"}
                </small>
              </div>
            </div>
          ))}
        </div>
      ),
      caption:
        r.toLocaleString("en-US") +
        " adapter parameters · " +
        2 * b +
        " MiB frozen base · schematic",
      tryIt: "Use a 4-bit base with the largest rank below 1% trainable.",
      success: a === 16 && b === 4,
      math: "W′ = W + BA, with scaling absorbed into B. A square n × n weight needs 2nr adapter parameters, compared with n² original parameters. The percentage uses the original as denominator.",
      note: "QLoRA passes gradients through a frozen quantized base into higher-precision adapters. Increasing rank allows more independent directions of change and adds optimizer state.",
    };
  }
  if (id === 3) {
    const soft = (x: number[]) => {
      const z = x.map((t) => Math.exp(t / a));
      return z.map((t) => t / z.reduce((s, k) => s + k, 0));
    };
    const logits = [4, 2.7, 2, 0],
      teacher = soft(logits),
      student = soft(
        [1.2, 2.6, 0.8, 0.4].map((t, i) => t + ((logits[i] - t) * b) / 100),
      );
    const kl = teacher.reduce((s, t, i) => s + t * Math.log(t / student[i]), 0);
    return {
      title: "Gap between predictions · KL divergence",
      metric: kl.toFixed(4) + " nats",
      controls: (
        <>
          {range(0, "Temperature", 0.5, 4, a + "×", 0.5)}
          {range(1, "Move student scores toward teacher", 0, 100, b + "%", 5)}
        </>
      ),
      fig: bars(["blue", "clear", "gray", "wide"], teacher, student),
      caption: (
        <>
          <span>“The sky is …”</span>
          <Legend
            items={[
              { color: colors[0], label: "Teacher" },
              { color: colors[1], label: "Student" },
            ]}
          />
        </>
      ),
      tryIt: "At temperature 1, bring the divergence below 0.01 nats.",
      success: a === 1 && kl < 0.01,
      math: "Divide each raw score (logit) by temperature, then apply softmax. KL = Σ p log(p/q), where p is teacher probability and q is student probability. The slider interpolates logits to illustrate matching. It does not run an optimizer.",
      note: "Higher temperature spreads probability over alternatives. In on-policy distillation the student generates the text so the teacher can give feedback on states the student actually visits.",
      extra: [
        "On-policy distillation",
        "https://thinkingmachines.ai/blog/on-policy-distillation/",
      ],
    };
  }
  if (id === 4) {
    const p = a / 6,
      adv = seq(6).map((i) =>
        p === 0 || p === 1 ? 0 : ((i < a ? 1 : 0) - p) / Math.sqrt(p * (1 - p)),
      );
    return {
      title: a ? "Correct answer advantage" : "No correct attempts · advantage",
      metric: (adv[0] > 0 ? "+" : "") + fmt(adv[0]),
      controls: range(0, "Verified answers out of six", 0, 6, a + " / 6"),
      fig: bars(
        adv.map((_, i) => (
          <>
            #{i + 1}
            {i < a ? (
              <CheckIcon size={14} aria-label="correct" className="text-accent" />
            ) : (
              <XIcon size={14} aria-label="wrong" className="text-warning" />
            )}
          </>
        )),
        adv.map((t) => t / Math.sqrt(5)),
        undefined,
        (t) => fmt(t * Math.sqrt(5)),
      ),
      caption: (
        <Legend
          items={[
            { color: colors[0], label: "Reinforce" },
            { color: colors[2], label: "Discourage" },
          ]}
        />
      ),
      tryIt: "Make every answer correct. What happens to the learning signal?",
      success: a === 6,
      math: "Advantage = (reward − group mean) ÷ group standard deviation. This toy version uses binary rewards and sets all advantages to zero for a tie. Policy clipping and any KL penalty are omitted.",
      note: "A group with identical rewards gives no relative preference signal. Tasks near the model’s current ability can provide a mix of successes and failures. A verifier that rewards shortcuts can also teach shortcuts.",
    };
  }
  if (id === 5) {
    const scores = seq(8).map((i) => Math.sin(i * 32 + b * 15 + 1) * 0.4 + 0.5),
      order = seq(8).sort((i, j) => scores[j] - scores[i]);
    return {
      title: "Active expert parameters",
      metric: a + "B / 8B",
      controls: (
        <>
          {choices(0, "Experts per token", [1, 2, 4, 8])}
          {choices(
            1,
            "Input token",
            [0, 1, 2, 3],
            ["Paris", "∑", "def", "river"],
          )}
        </>
      ),
      fig: (
        <div className="grid grid-cols-4 gap-3 p-[5%] text-center">
          {scores.map((s, i) => {
            const on = order.indexOf(i) < a;
            return (
              <div
                key={i}
                className={cn(
                  "rounded-card border py-[26px] text-[22px] transition-[background-color,color,border-color,scale] duration-300 motion-reduce:transition-none",
                  on
                    ? "scale-[1.03] border-accent bg-accent text-on-accent"
                    : "border-line",
                )}
              >
                E{i + 1}
                <small className="block font-mono text-sm tabular-nums">
                  {s.toFixed(2)}
                </small>
              </div>
            );
          })}
        </div>
      ),
      caption: (
        <>
          <span>Illustrative router scores</span>
          <Legend items={[{ color: colors[0], label: "Processes this token" }]} />
        </>
      ),
      tryIt: "Activate exactly one quarter of the experts, then switch tokens.",
      success: a === 2 && b !== 0,
      math: "Eight experts each contain 1B parameters. The top k scores select k billion active expert parameters. Shared attention, embeddings and communication costs are excluded.",
      note: "Sparse routing separates total capacity from per-token compute. The full expert pool still needs storage. Uneven routing can overload some devices, making load balancing important.",
    };
  }
  const compute = (tokens: number) => 6 * a * tokens,
    cost = compute(b) / 1000;
  return {
    title: "Estimated arithmetic operations",
    metric: fmt(cost) + " YFLOP",
    controls: (
      <>
        {choices(0, "Parameters (billions)", [1, 3, 8, 32, 70])}
        {range(1, "Training tokens (trillions)", 0.5, 15, b + "T", 0.5)}
      </>
    ),
    fig: (
      <Towers
        values={[compute(2), compute(b)]}
        names={["At 2T tokens", "Your run"]}
        unit="ZFLOP"
      />
    ),
    caption: "Same model size · 1 yottaFLOP = 1,000 zettaFLOP",
    tryIt: "Train an 8B model on as many tokens as possible below 0.25 YFLOP.",
    success: a === 8 && b === 5,
    math: "Approximate dense training FLOPs ≈ 6 × parameters × training tokens. A forward pass costs roughly 2 operations per weight per token and backpropagation roughly twice that. Long-context attention adds work.",
    note: "With a fixed compute budget you can train a larger network or feed a smaller one more tokens. Data quality, repetition and the eventual cost of inference also matter.",
  };
}

export const mlLlmTabs = [
  { id: "intro", label: "Start here" },
  ...path.map((topicIdx, orderIdx) => ({
    id: String(topicIdx),
    prefix: `0${orderIdx + 1}`,
    label: topics[topicIdx][0],
  })),
];

export const mlLlmConceptLessons: Record<string, string> = {
  "kv-cache": "0",
  quantization: "1",
  "fine-tuning": "2",
  distillation: "3",
  grpo: "4",
  "mixture-of-experts": "5",
  pretraining: "6",
  llm: "intro",
};

/** The goal box: a sparkle while open, a drawn check once the goal is met. */
function Challenge({ done, children }: { done: boolean; children: ReactNode }) {
  const check = useRef<AnimatedIconHandle>(null);
  useEffect(() => {
    if (done) check.current?.startAnimation();
  }, [done]);
  const layer = "col-start-1 row-start-1 transition-[opacity,scale] duration-300 motion-reduce:transition-none";
  return (
    <div className={challenge(done) + " flex items-start gap-3"}>
      <span
        aria-hidden="true"
        className={cn("mt-0.5 grid", done ? "text-accent" : "text-secondary")}
      >
        <SparklesIcon size={20} className={cn(layer, done ? "scale-50 opacity-0" : "opacity-100")} />
        <CircleCheckIcon
          ref={check}
          size={20}
          className={cn(layer, done ? "opacity-100" : "scale-50 opacity-0")}
        />
      </span>
      <p aria-live="polite">
        <span className="sr-only">{done ? "Solved: " : "Try it: "}</span>
        {children}
      </p>
    </div>
  );
}

/** External source link; its icon animates while the link is hovered or focused. */
function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  const icon = useRef<AnimatedIconHandle>(null);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={link}
      onPointerEnter={() => icon.current?.startAnimation()}
      onPointerLeave={() => icon.current?.stopAnimation()}
      onFocus={() => icon.current?.startAnimation()}
      onBlur={() => icon.current?.stopAnimation()}
    >
      {children}
      <ExternalLinkIcon ref={icon} size={15} aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function MlLlmLabView({
  tabId,
  onSelectTab,
}: {
  tabId: string;
  onSelectTab: (tabId: string) => void;
}) {
  const [state, update] = useState(defaults);
  const reduceMotion = useReducedMotion();
  const id = tabId === "intro" ? -1 : Number(tabId);
  const set = (i: number, n: number) =>
    update((old) =>
      old.map((row, k) =>
        k === id ? row.map((x, j) => (j === i ? n : x)) : row,
      ),
    );
  const idx = path.indexOf(id);
  const next = path[idx + 1];
  const lesson = lessons[id];
  const go = (n: number) => {
    onSelectTab(n < 0 ? "intro" : String(n));
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };
  const e = id < 0 ? null : experiment(id, state[id], set);
  const [name, desc, paper, url] = topics[id] ?? [];

  if (!e || !lesson) {
    return <Intro start={() => go(path[0])} />;
  }

  const changed = state[id].some((x, j) => x !== defaults[id][j]);

  return (
    <motion.section
      key={id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: fluid }}
      className={page}
    >
      <div className="mb-3 flex items-center gap-3">
        <div
          role="img"
          aria-label={"Lesson " + (idx + 1) + " of " + path.length}
          className="flex gap-1"
        >
          {path.map((_, k) => (
            <span
              key={k}
              className={cn(
                "h-1.5 w-5 rounded-full transition-colors duration-300",
                k <= idx ? "bg-accent" : "bg-line",
              )}
            />
          ))}
        </div>
        <span className={eyebrow + " text-accent"}>{name}</span>
      </div>
      <h1 className={title}>{lesson.goal}</h1>
      <p className={lead}>{lesson.why}</p>
      <div className={notes + " mt-6"}>
        <div>
          <h3 className={noteHeading}>How it works</h3>
          <p className={noteText}>{lesson.how}</p>
        </div>
        <div>
          <h3 className={noteHeading}>What to look for</h3>
          <p className={noteText}>{lesson.guide}</p>
        </div>
      </div>
      <article className={card}>
        <div className={plot}>
          <div className={eyebrow}>{e.title}</div>
          <h2 aria-live="polite" className={metric}>
            <motion.span
              key={e.metric}
              initial={{ opacity: 0.35, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: fluid }}
              className="inline-block"
            >
              {e.metric}
            </motion.span>
          </h2>
          <div className="grid min-h-[345px] flex-1 items-center max-[900px]:min-h-[200px]">
            {e.fig}
          </div>
          <footer
            className={caption + " flex flex-wrap items-center justify-center gap-x-4 gap-y-1"}
          >
            {e.caption}
          </footer>
        </div>
        <aside className={side}>
          <div className="-my-2 flex justify-end">
            <IconButton
              icon={RotateCcwIcon}
              label="Reset experiment"
              variant="ghost"
              disabled={!changed}
              onClick={() =>
                update(state.map((x, i) => (i === id ? defaults[i] : x)))
              }
            />
          </div>
          {e.controls}
          <Challenge done={e.success}>{e.tryIt}</Challenge>
        </aside>
      </article>
      <Check id={id} />
      <Disclosure
        title="Go deeper"
        chevronStart
        className="mt-7 border-t border-line pt-5"
        headerClassName="rounded-md text-muted hover:text-accent"
      >
        <p className={lead}>{desc}</p>
        <div className={notes + " mt-6"}>
          <div>
            <h3 className={noteHeading}>What changes</h3>
            <p className={noteText}>{e.note}</p>
          </div>
          <div>
            <h3 className={noteHeading}>Behind the numbers</h3>
            <p className={noteText}>{e.math}</p>
          </div>
        </div>
      </Disclosure>
      <div className={footerRow}>
        <SourceLink href={"https://arxiv.org/abs/" + url}>{paper}</SourceLink>
        {e.extra && <SourceLink href={e.extra[1]}>{e.extra[0]}</SourceLink>}
        <IconButton
          icon={next === undefined ? HomeIcon : ArrowRightIcon}
          label={
            next === undefined
              ? "Back to the start"
              : "Next lesson: " + topics[next][0]
          }
          variant="solid"
          size="lg"
          className="ml-auto"
          onClick={() => go(next ?? -1)}
        />
      </div>
    </motion.section>
  );
}
