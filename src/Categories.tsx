import { useState, useId, useMemo } from "react";
import { nodes, index } from "./concepts";
import { taxonomy, defaults, slug, hashtag, empty, type Edits } from "./tags";
import "./categories.css";
type Tree = ReturnType<typeof taxonomy>;
const storeKey = "kg:ml-llm:my-tags-v1";
export function useCategories() {
  const [edits, set] = useState<Edits>(() => {
    try {
      return JSON.parse(localStorage.getItem(storeKey) || "null") ?? empty;
    } catch {
      return empty;
    }
  });
  const [saved, mark] = useState(true);
  const tree = useMemo(() => taxonomy(edits), [edits]);
  function write(next: Edits) {
    set(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
      mark(true);
    } catch {
      mark(false);
    }
  }
  return { tree, edits, write, saved };
}
type Library = ReturnType<typeof useCategories>;
const groups: Record<string, string> = {
  "Data essentials": "Dataset|Features|Labels|Data cleaning",
  "Prediction tasks": "Supervised learning|Classification|Regression",
  "Learning from structure":
    "Unsupervised learning|Clustering|Self-supervision",
  Foundations: "Machine learning|Neural network|Weights",
  "Training/Error signals": "Loss|Cross-entropy|Gradient|Backpropagation",
  "Training/Updates": "Gradient descent|Learning rate|AdamW|Batch|Epoch",
  "Text units": "Tokenization|Tokens|Vocabulary",
  "Meaning & retrieval": "Embeddings|Vector|Cosine similarity|Semantic search",
  "Sequence structure": "Position encoding|Context window",
  "Transformer blocks": "Transformer|Feed-forward layer|Residual connection",
  "Attention mechanics/Matching & content": "Query|Key|Value",
  "Attention mechanics/Rules & variants":
    "Attention|Causal mask|Grouped-query attention",
  "Expert routing": "Router|Mixture of experts",
  "Language modeling": "LLM|Pretraining|Next-token prediction|Inference",
  "Token scores": "Logits|Softmax|Temperature",
  Decoding: "Sampling|Top-p sampling|Greedy decoding",
  Adaptation: "Fine-tuning|Instruction tuning|LoRA|QLoRA|Distillation",
  "Feedback/Learning preferences": "Preference data|Reward model|RLHF|DPO",
  "Feedback/Reward optimization": "Reinforcement learning|GRPO|Verifier",
  Compression: "Quantization|Pruning|Model size",
  "Attention efficiency": "KV cache|Cache quantization|FlashAttention",
  Serving: "Speculative decoding|Batching|Throughput|Latency|GPU memory",
  Testing: "Evaluation|Validation set|Test set|Benchmark",
  "Model behavior":
    "Generalization|Overfitting|Regularization|Dropout|Hallucination",
  "Quality metrics": "Accuracy|Perplexity",
};
export const paths = new Map<string, string[]>();
for (const [group, list] of Object.entries(groups))
  for (const name of list.split("|")) {
    const item = index.get(name);
    if (!item || paths.has(name))
      throw Error("Invalid group membership " + name);
    paths.set(name, [item.group, ...group.split("/")]);
  }
if (paths.size !== nodes.length) throw Error("Missing group membership");
export function matchesTag(tree: Tree, name: string, t: string) {
  return t.startsWith("@")
    ? paths.get(name)!.includes(t.slice(1))
    : tree.tags[name].includes(t);
}
export function EditTags({
  name,
  library,
}: {
  name: string;
  library: Library;
}) {
  const [editing, edit] = useState(false),
    [draft, type] = useState(""),
    [parent, nest] = useState("");
  const id = useId();
  const { edits, tree, write, saved } = library;
  const t = slug(draft),
    root = slug(name),
    existing = tree.options.includes(t);
  const current = tree.tags[name],
    custom = edits.terms[name] ?? defaults;
  const invalid = (key: string) =>
    key === root || tree.ancestors(key).includes(root);
  const error = !t
    ? "Enter a category"
    : current.includes(t)
      ? "Already assigned"
      : invalid(t) || (!existing && invalid(parent))
        ? "Choose a broader category to avoid a cycle."
        : "";
  function add() {
    if (error) return;
    const extra = existing ? edits.extra : { ...edits.extra, [t]: parent };
    write({
      extra,
      terms: {
        ...edits.terms,
        [name]: {
          add: [...new Set([...custom.add, t])],
          remove: custom.remove.filter((x) => x !== t),
        },
      },
    });
    type("");
    nest("");
  }
  function remove(key: string) {
    write({
      ...edits,
      terms: {
        ...edits.terms,
        [name]: {
          add: custom.add.filter((x) => x !== key),
          remove: [...custom.remove, key],
        },
      },
    });
  }
  if (!editing)
    return (
      <button className="editTags" onClick={() => edit(true)}>
        {current.length ? "Edit tags" : "+ Add tags"}
      </button>
    );
  return (
    <div className="tagEditor">
      <div className="row">
        <b>Edit tags</b>
        <button onClick={() => edit(false)}>Done</button>
      </div>
      <small>Choose a broader category. Changes apply only to this term.</small>
      <div className="removable">
        {current.map((k) => (
          <button
            key={k}
            onClick={() => remove(k)}
            aria-label={"Remove " + hashtag(k)}
          >
            {hashtag(k)} ×
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          autoFocus
          list={id}
          aria-label="Category"
          value={draft}
          placeholder="Find or create a tag"
          onChange={(e) => {
            type(e.target.value);
            nest("");
          }}
        />
        <datalist id={id}>
          {tree.options
            .filter((k) => !current.includes(k) && !invalid(k))
            .map((k) => (
              <option key={k} value={hashtag(k)} />
            ))}
        </datalist>
        {t && !existing && (
          <label>
            Parent for {hashtag(t)}
            <select value={parent} onChange={(e) => nest(e.target.value)}>
              <option value="">None · top level</option>
              {tree.options
                .filter((k) => !invalid(k))
                .map((k) => (
                  <option value={k} key={k}>
                    {hashtag(k)}
                  </option>
                ))}
            </select>
          </label>
        )}
        {draft && error && <small>{error}</small>}
        <div className="row">
          <button
            type="button"
            disabled={!edits.terms[name]}
            onClick={() => {
              const terms = { ...edits.terms };
              delete terms[name];
              write({ ...edits, terms });
            }}
          >
            Restore defaults
          </button>
          <button type="submit" disabled={!!error}>
            Add tag
          </button>
        </div>
      </form>
      <small>
        {saved
          ? "Saved in this browser."
          : "Browser storage unavailable. Changes are temporary."}
      </small>
    </div>
  );
}
export function Branches({
  tag,
  tree,
  visit,
  pick,
}: {
  tag: string;
  tree: Tree;
  visit: (key: string) => void;
  pick: (s: string) => void;
}) {
  const group = tag.startsWith("@"),
    up = new Set<string>(),
    down = new Set<string>();
  if (group) {
    for (const path of paths.values()) {
      const i = path.indexOf(tag.slice(1));
      if (i < 0) continue;
      if (i > 0) up.add("@" + path[i - 1]);
      if (i < path.length - 1) down.add("@" + path[i + 1]);
    }
  } else {
    for (const p of tree.graph.get(tag) ?? []) up.add(p);
    for (const k of tree.options)
      if (
        tree.graph.get(k)?.includes(tag) &&
        nodes.some((n) => tree.tags[n.name].includes(k))
      )
        down.add(k);
  }
  const term = tree.terms.get(tag);
  function links(title: string, set: Set<string>) {
    return (
      set.size > 0 && (
        <div className="branch">
          <small>{title}</small>
          <div>
            {[...set].map((k) => (
              <button key={k} onClick={() => visit(k)}>
                {hashtag(k)} ·{" "}
                {nodes.filter((n) => matchesTag(tree, n.name, k)).length}
              </button>
            ))}
          </div>
        </div>
      )
    );
  }
  return (
    <div className="branches">
      {term && (
        <button className="jump" onClick={() => pick(term)}>
          Open {term} as a term →
        </button>
      )}
      {links(group ? "Parent group" : "Broader tags", up)}
      {links(group ? "Subgroups" : "Narrower tags", down)}
    </div>
  );
}
