import { useState } from "react";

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
export function Check({ id }: { id: number }) {
  const [answer, pick] = useState(-1),
    l = lessons[id];
  return (
    <div className="quiz">
      <div className="heading">Check your understanding</div>
      <h3>{l.check}</h3>
      <div>
        {l.answers.map((a, i) => (
          <button key={a} aria-pressed={answer === i} onClick={() => pick(i)}>
            {a}
          </button>
        ))}
      </div>
      {answer >= 0 && (
        <p aria-live="polite">
          <b>
            {answer === l.correct ? "Exactly. " : "Think about it this way. "}
          </b>
          {l.reason}
        </p>
      )}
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
    finished = step === targets.length;
  return (
    <section>
      <div className="heading">Start here · One prediction at a time</div>
      <h1>How does a language model learn?</h1>
      <p>
        A large language model (LLM) is a program that learns patterns in text.
        Its basic job is to predict what might come next. Repeating that simple
        step can produce a sentence, an explanation or a whole page of code.
      </p>
      <article>
        <div className="plot">
          <div className="heading">A tiny model with four possible endings</div>
          <h2>
            The sky is{" "}
            <span className="blank">
              {step ? words[targets[step - 1]] : "…"}
            </span>
          </h2>
          <div className="bars" aria-live="polite">
            {words.map((word, i) => (
              <div key={word}>
                <span>{word}</span>
                <div className="bar">
                  <i
                    style={{
                      background:
                        step && targets[step - 1] === i
                          ? "var(--iris)"
                          : "var(--mint)",
                      width: chances[i] * 100 + "%",
                    }}
                  />
                  <small>{(100 * chances[i]).toFixed(1)}%</small>
                </div>
              </div>
            ))}
          </div>
          <footer>
            {step
              ? "Purple marks the ending in the last example."
              : "Each ending starts with the same chance."}
          </footer>
        </div>
        <aside>
          <div className="row">
            <div className="heading">
              Practice · {step} / {targets.length}
            </div>
            <button onClick={() => advance(0)}>↺ Reset</button>
          </div>
          <h3>
            {finished
              ? "Now it prefers “blue.”"
              : "Next example: “The sky is " + words[targets[step]] + ".”"}
          </h3>
          <div>
            {finished
              ? "Blue appeared five times. The model learned a preference, but other endings are still possible."
              : step
                ? "Notice how the last example changed all four chances. Predict which bar will rise next."
                : "Teach the model one sentence. Watch what happens to the chance of “blue.”"}
          </div>
          <button
            className="primary"
            onClick={() => (finished ? start() : advance(step + 1))}
          >
            {finished ? "Explore pretraining →" : "Learn from this example →"}
          </button>
          <div className="challenge">
            <strong>What actually changed?</strong>Each ending has an adjustable
            number called a weight. Training nudges those numbers so the
            observed ending becomes more likely. This demo really updates four
            weights.
          </div>
        </aside>
      </article>
      <div className="notes">
        <div>
          <h3>Training means learning</h3>
          <p>
            Text is split into pieces called tokens. A token might be a word,
            part of a word or punctuation. Real models use many layers of
            calculations to predict a token from the text before it.
          </p>
        </div>
        <div>
          <h3>Inference means using what was learned</h3>
          <p>
            When you ask a question, the model uses its weights to choose a
            token, adds it to the text, then repeats. An ordinary reply leaves
            the weights unchanged.
          </p>
        </div>
      </div>
      <div className="road">
        <div>
          <h3>1 · Build a foundation</h3>
          <p>
            Pretraining teaches broad patterns. An architecture choice like a
            mixture of experts determines which parts do the work.
          </p>
        </div>
        <div>
          <h3>2 · Shape the behavior</h3>
          <p>
            Fine-tuning shows what good answers look like. Rewards tell the
            model which attempts worked. Distillation lets a smaller model learn
            from a stronger one.
          </p>
        </div>
        <div>
          <h3>3 · Run it efficiently</h3>
          <p>
            Quantization shrinks the numbers stored on your device. A KV cache
            saves work as a conversation grows.
          </p>
        </div>
      </div>
      <div className="links">
        <span>Next, see what it takes to scale up this exercise.</span>
        <button onClick={start}>Explore pretraining →</button>
      </div>
    </section>
  );
}
