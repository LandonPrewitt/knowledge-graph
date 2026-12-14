// Each entry names only immediate parents. Broader tags follow the same hierarchy.
const parents: Record<string, string> = {
  Dataset: "data-collections",
  Features: "data-variables",
  Labels: "data-variables",
  "Supervised learning": "learning-paradigms",
  Classification: "prediction-tasks",
  Regression: "prediction-tasks",
  "Unsupervised learning": "learning-paradigms",
  Clustering: "unsupervised-learning",
  "Self-supervision": "learning-paradigms",
  "Data cleaning": "data-preprocessing",
  "Machine learning": "artificial-intelligence",
  "Neural network": "model-architectures",
  Weights: "model-parameters",
  Loss: "training-objectives",
  "Cross-entropy": "loss-functions information-theory",
  Backpropagation: "automatic-differentiation",
  Gradient: "differential-calculus",
  "Gradient descent": "first-order-optimizers",
  "Learning rate": "optimizer-hyperparameters",
  AdamW: "adaptive-optimizers",
  Batch: "data-collections training-units",
  Epoch: "training-units",
  Tokenization: "text-preprocessing",
  Tokens: "text-units",
  Vocabulary: "language-resources",
  Embeddings: "vector-representations",
  Vector: "linear-algebra",
  "Cosine similarity": "similarity-measures",
  "Semantic search": "information-retrieval",
  "Position encoding": "encoding-methods",
  "Context window": "model-properties",
  Transformer: "neural-network",
  Attention: "neural-network-mechanisms",
  Query: "attention-vectors",
  Key: "attention-vectors",
  Value: "attention-vectors",
  "Causal mask": "attention-masks",
  "Feed-forward layer": "neural-network-layers",
  "Residual connection": "network-connections",
  "Mixture of experts": "model-architectures",
  Router: "neural-network-components",
  "Grouped-query attention": "attention",
  LLM: "language-models generative-models",
  Pretraining: "training-stages",
  "Next-token prediction": "language-modeling-tasks",
  Logits: "model-outputs",
  Softmax: "activation-functions probability-transformations",
  Temperature: "decoding-hyperparameters",
  Sampling: "decoding-methods",
  "Top-p sampling": "sampling",
  "Greedy decoding": "decoding-methods",
  Inference: "model-execution",
  "Fine-tuning": "model-adaptation",
  "Instruction tuning": "supervised-fine-tuning",
  LoRA: "parameter-efficient-fine-tuning",
  QLoRA: "lora",
  Distillation: "knowledge-transfer model-compression",
  "Preference data": "supervision-data",
  "Reward model": "scoring-models",
  "Reinforcement learning": "learning-paradigms",
  RLHF: "reinforcement-learning preference-learning",
  DPO: "preference-learning fine-tuning",
  GRPO: "policy-optimization",
  Verifier: "evaluation-tools",
  Quantization: "numerical-compression",
  Pruning: "structural-compression",
  "Model size": "model-properties",
  "KV cache": "attention-caches",
  "Cache quantization": "quantization cache-compression",
  FlashAttention: "attention-algorithms",
  "Speculative decoding": "decoding-methods inference-optimization",
  Batching: "execution-strategies",
  Throughput: "performance-metrics",
  Latency: "performance-metrics",
  "GPU memory": "hardware-memory",
  Evaluation: "model-assessment",
  "Validation set": "dataset-splits",
  "Test set": "dataset-splits",
  Generalization: "model-properties",
  Overfitting: "learning-failures",
  Regularization: "training-methods",
  Dropout: "regularization",
  Accuracy: "classification-metrics",
  Perplexity: "language-model-metrics",
  Hallucination: "generation-errors",
  Benchmark: "evaluation-tools",
};
const categories: Record<string, string> = {
  "artificial-intelligence": "computer-science",
  "dataset-splits": "data-collections",
  "data-variables": "data-representation",
  "supervision-data": "training-data",
  "learning-paradigms": "machine-learning",
  "prediction-tasks": "machine-learning-tasks",
  "data-preprocessing": "data-preparation",
  "text-preprocessing": "data-preprocessing natural-language-processing",
  "model-architectures": "machine-learning",
  "model-parameters": "model-components",
  "training-objectives": "optimization",
  "loss-functions": "training-objectives",
  "automatic-differentiation": "differentiation",
  differentiation: "calculus",
  "differential-calculus": "calculus",
  calculus: "mathematics",
  "linear-algebra": "mathematics",
  "first-order-optimizers": "optimization-algorithms",
  "adaptive-optimizers": "first-order-optimizers",
  "optimization-algorithms": "optimization",
  "optimizer-hyperparameters": "training-hyperparameters",
  "training-hyperparameters": "hyperparameters",
  "training-units": "model-training",
  "text-units": "natural-language-processing",
  "language-resources": "natural-language-processing",
  "vector-representations": "data-representation",
  "similarity-measures": "mathematics",
  "encoding-methods": "data-representation",
  "neural-network-mechanisms": "neural-network-components",
  "neural-network-components": "model-components",
  "attention-vectors": "attention-components",
  "attention-masks": "attention-components",
  "attention-components": "neural-network-components",
  "neural-network-layers": "neural-network-components",
  "network-connections": "neural-network-components",
  "language-models": "statistical-models natural-language-processing",
  "generative-models": "machine-learning-models",
  "training-stages": "model-training",
  "language-modeling-tasks":
    "natural-language-processing machine-learning-tasks",
  "activation-functions": "mathematical-functions",
  "probability-transformations": "mathematical-functions",
  "decoding-hyperparameters": "hyperparameters",
  "decoding-methods": "text-generation",
  "text-generation": "natural-language-processing",
  "model-adaptation": "training-methods",
  "supervised-fine-tuning": "fine-tuning supervised-learning",
  "parameter-efficient-fine-tuning": "fine-tuning",
  "knowledge-transfer": "training-methods",
  "preference-learning": "training-methods",
  "scoring-models": "machine-learning-models",
  "policy-optimization": "reinforcement-learning",
  "training-methods": "model-training",
  "evaluation-tools": "model-assessment",
  "numerical-compression": "compression-methods",
  "structural-compression": "model-compression",
  "model-compression": "compression-methods",
  "cache-compression": "compression-methods inference-optimization",
  "attention-caches": "caches",
  caches: "data-structures",
  "attention-algorithms": "neural-network-algorithms",
  "execution-strategies": "model-execution",
  "performance-metrics": "metrics",
  "hardware-memory": "computer-hardware",
  "learning-failures": "model-errors",
  "classification-metrics": "evaluation-metrics",
  "language-model-metrics": "evaluation-metrics",
  "evaluation-metrics": "metrics model-assessment",
  "generation-errors": "model-errors",
  "machine-learning-models": "machine-learning",
};
export const slug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
export const hashtag = (tag: string) =>
  tag.startsWith("@") ? tag.slice(1) : "#" + tag;
export type Custom = { add: string[]; remove: string[] };
export type Edits = {
  terms: Record<string, Custom>;
  extra: Record<string, string>;
};
export const empty: Edits = { terms: {}, extra: {} };
export const defaults: Custom = { add: [], remove: [] };
export function taxonomy(edits: Edits) {
  const graph = new Map<string, string[]>();
  for (const [key, value] of Object.entries({ ...categories, ...edits.extra }))
    graph.set(key, value ? value.split(" ") : []);
  const terms = new Map<string, string>();
  for (const [name, value] of Object.entries(parents)) {
    terms.set(slug(name), name);
    graph.set(slug(name), value.split(" "));
  }
  function ancestors(root: string) {
    const result = new Set<string>(),
      pending = [root];
    while (pending.length)
      for (const parent of graph.get(pending.shift()!) ?? []) {
        if (parent === root) throw Error("Circular category hierarchy");
        if (!result.has(parent)) {
          result.add(parent);
          pending.push(parent);
        }
      }
    return [...result];
  }
  const tags: Record<string, string[]> = {};
  for (const name of Object.keys(parents)) {
    const { add, remove } = edits.terms[name] ?? defaults;
    const all = new Set([
      ...ancestors(slug(name)),
      ...add.flatMap((t) => [t, ...ancestors(t)]),
    ]);
    tags[name] = [...all].filter((t) => !remove.includes(t));
  }
  const options = [
    ...new Set([
      ...graph.keys(),
      ...Array.from(graph.values()).flat(),
      ...Object.values(tags).flat(),
    ]),
  ].sort();
  return { tags, terms, graph, options, ancestors };
}
