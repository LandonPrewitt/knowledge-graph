import Graph from "./Graph";
import { Intro, Check, path, lessons } from "./Guide";
import { useState } from "react";
import "./lab.css";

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
const colors = ["var(--mint)", "var(--iris)", "var(--gold)"];
function Towers({
  values,
  names,
  unit,
}: {
  values: number[];
  names: string[];
  unit: string;
}) {
  const max = Math.max(16, ...values);
  return (
    <div>
      <svg
        viewBox="0 0 720 320"
        role="img"
        aria-label={values
          .map((v, i) => names[i] + " " + fmt(v) + unit)
          .join(", ")}
      >
        {values.map((v, i) => {
          const h = (210 * v) / max,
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
      <div
        style={{
          display: "flex",
          justifyContent: "space-around",
          fontWeight: 600,
        }}
      >
        {values.map((v, i) => (
          <span key={i} style={{ color: colors[i] }}>
            {names[i]} · {fmt(v)} {unit}
          </span>
        ))}
      </div>
    </div>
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
    <div className="control">
      <strong>{name}</strong>
      <div className="options">
        {options.map((n, k) => (
          <button key={n} aria-pressed={v[i] === n} onClick={() => set(i, n)}>
            {labels[k]}
          </button>
        ))}
      </div>
    </div>
  );
  const range = (
    i: number,
    name: string,
    min: number,
    max: number,
    label: string,
    step = 1,
  ) => (
    <label className="control">
      <strong>
        {name}
        <output>{label}</output>
      </strong>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={v[i]}
        onChange={(e) => set(i, +e.target.value)}
      />
    </label>
  );
  const bars = (
    names: string[],
    x: number[],
    y?: number[],
    unit = (z: number) => pct(z),
  ) => (
    <div className="bars">
      {x.map((z, i) => (
        <div key={i}>
          <span>{names[i]}</span>
          <div>
            {[z, ...(y ? [y[i]] : [])].map((t, j) => (
              <div className="bar" key={j}>
                <i
                  style={{
                    width: Math.abs(t) * 100 + "%",
                    background: colors[t < 0 ? 2 : j],
                  }}
                />
                <small>{unit(t)}</small>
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
      fig: (
        <svg
          viewBox="0 0 720 330"
          role="img"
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
          {[x, y].map((l, j) => (
            <polyline
              key={j}
              points={l
                .map((t, i) => 57 + i * 16 + "," + (165 - t * 140))
                .join(" ")}
              stroke={colors[j]}
              strokeWidth="3"
              fill="none"
              strokeDasharray={j ? "6 4" : ""}
            />
          ))}
          {y.map((t, i) => (
            <circle
              key={i}
              cx={57 + i * 16}
              cy={165 - t * 140}
              r="4"
              fill={colors[1]}
            />
          ))}
        </svg>
      ),
      caption:
        "Solid = original · Dots = rounded · Average rounding error " +
        err.toFixed(5),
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
        <div className="matrix">
          {["Frozen W", "B", "A"].map((s, i) => (
            <div key={s}>
              {i > 0 && <b>{i === 1 ? "+" : "×"}</b>}
              <div>
                <i
                  style={{
                    width: i === 1 ? 8 + a * 0.6 : 150,
                    height: i === 2 ? 8 + a * 0.6 : 150,
                    backgroundColor: colors[i],
                  }}
                />
                {s}
                <small>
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
      caption: "“The sky is …” · Top bar = teacher · Bottom = student",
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
        adv.map((_, i) => "#" + (i + 1) + (i < a ? " ✓" : " ×")),
        adv.map((t) => t / Math.sqrt(5)),
        undefined,
        (t) => fmt(t * Math.sqrt(5)),
      ),
      caption:
        "Relative advantage · Mint = reinforce · Amber = discourage · Length = magnitude",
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
        <div className="experts">
          {scores.map((s, i) => (
            <div key={i} className={order.indexOf(i) < a ? "on" : ""}>
              E{i + 1}
              <small>{s.toFixed(2)}</small>
            </div>
          ))}
        </div>
      ),
      caption:
        "Illustrative router scores · Highlighted experts process this token",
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

export default function Lab() {
  const [id, select] = useState(-2),
    [state, update] = useState(defaults);
  const set = (i: number, n: number) =>
    update((old) =>
      old.map((row, k) =>
        k === id ? row.map((x, j) => (j === i ? n : x)) : row,
      ),
    );
  const idx = path.indexOf(id),
    next = path[idx + 1],
    lesson = lessons[id];
  const go = (n: number) => {
    select(n);
    window.scrollTo(0, 0);
  };
  const e = id < 0 ? null : experiment(id, state[id], set);
  const [name, desc, paper, url] = topics[id] ?? [];
  return (
    <main className={id === -2 ? "lab mapping" : "lab"}>
      <div className="wrap">
        <header>
          <span className="logo">◈</span> MODEL ENGINEERING <span>/</span>{" "}
          INTERACTIVE FIELD GUIDE
        </header>
        <nav aria-label="Experiments">
          <button aria-pressed={id === -2} onClick={() => go(-2)}>
            Knowledge map
          </button>
          <button aria-pressed={id === -1} onClick={() => go(-1)}>
            Start here
          </button>
          {path.map((i, j) => (
            <button key={i} aria-pressed={i === id} onClick={() => select(i)}>
              <small>0{j + 1}</small>
              {topics[i][0]}
            </button>
          ))}
        </nav>
        {id === -2 ? (
          <Graph go={go} />
        ) : !e ? (
          <Intro start={() => go(path[0])} />
        ) : (
          <section key={id}>
            <div className="heading">
              Lesson {idx + 1} of {path.length} · {name}
            </div>
            <h1>{lesson.goal}</h1>
            <p>{lesson.why}</p>
            <div className="notes explain">
              <div>
                <h3>How it works</h3>
                <p>{lesson.how}</p>
              </div>
              <div>
                <h3>What to look for</h3>
                <p>{lesson.guide}</p>
              </div>
            </div>
            <article>
              <div className="plot">
                <div className="heading">{e.title}</div>
                <h2 aria-live="polite">{e.metric}</h2>
                <div className="figure">{e.fig}</div>
                <footer>{e.caption}</footer>
              </div>
              <aside>
                <div className="row">
                  <div className="heading">Experiment</div>
                  <button
                    onClick={() =>
                      update(state.map((x, i) => (i === id ? defaults[i] : x)))
                    }
                  >
                    ↺ Reset
                  </button>
                </div>
                {e.controls}
                <div className={"challenge " + (e.success ? "done" : "")}>
                  <strong>{e.success ? "✓ Solved" : "Try it"}</strong>
                  {e.tryIt}
                </div>
              </aside>
            </article>
            <Check id={id} />
            <details>
              <summary>Go deeper · Technical terms and calculations</summary>
              <p>{desc}</p>
              <div className="notes explain">
                <div>
                  <h3>What changes</h3>
                  <p>{e.note}</p>
                </div>
                <div>
                  <h3>Behind the numbers</h3>
                  <p>{e.math}</p>
                </div>
              </div>
            </details>
            <div className="links">
              <a
                href={"https://arxiv.org/abs/" + url}
                target="_blank"
                rel="noreferrer"
              >
                {paper} ↗
              </a>
              {e.extra && (
                <a href={e.extra[1]} target="_blank" rel="noreferrer">
                  {e.extra[0]} ↗
                </a>
              )}
              <button onClick={() => go(next ?? -1)}>
                {next === undefined
                  ? "Back to the first exercise"
                  : "Next · " + topics[next][0]}{" "}
                →
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
