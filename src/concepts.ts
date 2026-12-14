const resources: Record<string, string> = {
  clean:
    "https://developers.google.com/machine-learning/crash-course/numerical-data/scrubbing",
  adam: "https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html",
  vocab: "https://huggingface.co/docs/tokenizers/api/tokenizer",
  cos: "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.cosine_similarity.html",
  semantic:
    "https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html",
  attention: "https://arxiv.org/abs/1706.03762",
  moe: "https://arxiv.org/abs/1701.06538",
  gqa: "https://arxiv.org/abs/2305.13245",
  decode: "https://huggingface.co/docs/transformers/generation_strategies",
  top: "https://arxiv.org/abs/1904.09751",
  qlora: "https://arxiv.org/abs/2305.14314",
  dpo: "https://arxiv.org/abs/2305.18290",
  rm: "https://arxiv.org/abs/2203.02155",
  grpo: "https://arxiv.org/abs/2402.03300",
  verify: "https://arxiv.org/abs/2110.14168",
  prune:
    "https://docs.pytorch.org/tutorials/intermediate/pruning_tutorial.html",
  memory: "https://huggingface.co/docs/transformers/model_memory_anatomy",
  cache: "https://huggingface.co/docs/transformers/cache_explanation",
  kivi: "https://arxiv.org/abs/2402.02750",
  flash: "https://arxiv.org/abs/2205.14135",
  spec: "https://arxiv.org/abs/2211.17192",
  batching: "https://huggingface.co/docs/transformers/continuous_batching",
  bench: "https://mlcommons.org/benchmarks/inference-datacenter/",
  through: "https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html",
};
export const catalog = [
  [
    "Data & tasks",
    [
      [
        "Dataset",
        "A collection of examples analyzed together. A housing dataset might have one row per sale, with columns for floor area, location and price.",
        "data-set-or-dataset",
      ],
      [
        "Features",
        "Input variables a model uses to make a prediction. They can be measured directly, like age, or computed, like the number of words in an email.",
        "feature",
      ],
      [
        "Labels",
        "Target values attached to examples. A label can be a category like “spam” or a number like the actual selling price of a house.",
        "label",
      ],
      [
        "Supervised learning",
        "A training approach that learns a rule from pairs of inputs and known targets. The rule is then used to predict targets for new inputs.",
        "supervised-machine-learning",
      ],
      [
        "Classification",
        "A prediction task where the possible answers are categories. A classifier might estimate the probability that an image shows a cat, dog or bird.",
        "classification-model",
      ],
      [
        "Regression",
        "A prediction task that estimates a numerical quantity on a scale. For example, a model might predict the minutes until a train arrives.",
        "regression-model",
      ],
      [
        "Unsupervised learning",
        "A family of methods that finds structure in data without supplied target answers. The structure might be groups, patterns of variation or unusual examples.",
        "unsupervised-machine-learning",
      ],
      [
        "Clustering",
        "A method that groups examples according to a chosen notion of similarity. Changing the features or distance measure can change which examples end up together.",
        "clustering",
      ],
      [
        "Self-supervision",
        "Training in which the input itself supplies the correct answer. A language model can use the beginning of a sentence as input and its next token as the target.",
        "self-supervised-learning",
      ],
      [
        "Data cleaning",
        "The process of identifying and handling problems in data, such as duplicates, missing measurements and incorrect labels. Decisions about what to remove affect what the model learns.",
        "clean",
      ],
    ],
  ],
  [
    "Learning & math",
    [
      [
        "Machine learning",
        "A field of computing that builds systems whose behavior improves through experience with data or feedback. A spam filter can learn patterns from labeled mail.",
        "machine-learning",
      ],
      [
        "Neural network",
        "A prediction function built from connected layers of simple calculations. Training adjusts the numbers in those layers to turn inputs into useful outputs.",
        "neural-network",
      ],
      [
        "Weights",
        "Learned numerical coefficients that scale and combine signals inside a model. Their values persist when the trained model is saved and loaded again.",
        "weight",
      ],
      [
        "Loss",
        "A numerical penalty measuring how far a prediction is from a training target. Training usually tries to reduce the average penalty across examples.",
        "loss",
      ],
      [
        "Cross-entropy",
        "A measure of how poorly predicted probabilities match a target distribution. With one correct answer, the loss is the negative logarithm of the probability assigned to that answer.",
        "cross-entropy",
      ],
      [
        "Backpropagation",
        "An algorithm that applies the chain rule of calculus backward through a network. It calculates how changing each parameter would affect the loss, without updating the parameters itself.",
        "backpropagation",
      ],
      [
        "Gradient",
        "A vector with one derivative per adjustable input. Each entry estimates how much the output would change for a tiny increase in that input, holding the others fixed.",
        "gradient",
      ],
      [
        "Gradient descent",
        "An optimization method that subtracts a scaled gradient from the current parameters. Small enough steps can move the model toward lower loss.",
        "gradient-descent",
      ],
      [
        "Learning rate",
        "A training setting that multiplies the optimizer’s proposed update. A very small rate slows progress, while a very large one can overshoot useful solutions.",
        "learning-rate",
      ],
      [
        "AdamW",
        "An optimizer that uses running estimates of gradients and their squares to scale updates. AdamW applies weight decay separately, gently shrinking selected parameters at each step.",
        "adam",
      ],
      [
        "Batch",
        "A set of examples processed together. In training, their losses are often averaged to compute one update. In serving, requests can share a computation.",
        "batch",
      ],
      [
        "Epoch",
        "One pass through the training dataset. If 1,000 examples are used exactly once in groups of 50, one epoch contains 20 batches.",
        "epoch",
      ],
    ],
  ],
  [
    "Text & meaning",
    [
      [
        "Tokenization",
        "The procedure that breaks input text into units and maps those units to IDs. The same sentence can have different lengths under different tokenizers.",
        "tokenizer",
      ],
      [
        "Tokens",
        "Individual units in a model’s input or output sequence. A token ID can represent a word, a fragment, a byte, punctuation or a special instruction like end of text.",
        "token",
      ],
      [
        "Vocabulary",
        "The mapping between token pieces and the numerical IDs a particular tokenizer recognizes. Its size usually determines how many next-token scores the model produces.",
        "vocab",
      ],
      [
        "Embeddings",
        "Learned numerical representations of items, usually vectors. Training determines which relationships they capture. Nearby sentence embeddings may express similar meanings.",
        "embedding-vector",
      ],
      [
        "Vector",
        "An ordered sequence of numbers. For example, [3, 4] describes a point in two dimensions. Language models use many more dimensions to represent information.",
        "vector",
      ],
      [
        "Cosine similarity",
        "The dot product of two nonzero vectors divided by the product of their lengths. It measures alignment from −1 for opposite directions to 1 for the same direction.",
        "cos",
      ],
      [
        "Semantic search",
        "A search method that retrieves results by meaning. A system can embed a question and documents, then return nearby documents even when their wording differs.",
        "semantic",
      ],
      [
        "Position encoding",
        "A way to represent the order or relative distance of tokens. Some models add a position vector to each input, while others rotate query and key vectors according to position.",
        "positional-encoding",
      ],
      [
        "Context window",
        "The span of tokens available to a model for a prediction. A model with a fixed total limit often needs to fit the prompt and generated response inside that limit.",
        "context-window",
      ],
    ],
  ],
  [
    "Model architecture",
    [
      [
        "Transformer",
        "A neural network architecture built from repeated blocks that mix information across positions through attention and transform each position through learned layers. Many language models use a decoder-only variant.",
        "transformer",
      ],
      [
        "Attention",
        "A calculation that lets one position retrieve information from others. It scores how well a query matches each key, then combines the corresponding values using those scores as weights after normalization.",
        "attention",
      ],
      [
        "Query",
        "In attention, a vector computed from the representation at the position requesting information. Its match with other positions’ keys determines how much attention they get.",
        "attention",
      ],
      [
        "Key",
        "In attention, a vector computed for a source position so queries can score how relevant that position is. The key helps determine where to look.",
        "attention",
      ],
      [
        "Value",
        "In attention, a vector containing information to pass from a source position. The output is a weighted sum of these vectors, with weights determined by query–key matches.",
        "attention",
      ],
      [
        "Causal mask",
        "A restriction on attention that blocks information from later positions. It lets a model practice predicting many next tokens in parallel without seeing future answers.",
        "attention",
      ],
      [
        "Feed-forward layer",
        "A block that applies the same learned nonlinear transformation to each token separately. It commonly expands a vector into more dimensions, applies an activation and projects it back.",
        "attention",
      ],
      [
        "Residual connection",
        "A shortcut that adds a block’s input to its transformed output. A block can learn a correction to the existing representation while keeping a direct path for signals and gradients.",
        "attention",
      ],
      [
        "Mixture of experts",
        "A network design that combines multiple subnetworks called experts. In a sparse mixture, a routing function chooses only a few experts per token, keeping computation below the cost of running them all.",
        "moe",
      ],
      [
        "Router",
        "A learned scoring function in a mixture of experts. It uses a token’s current representation to select experts and usually assigns weights to their outputs.",
        "moe",
      ],
      [
        "Grouped-query attention",
        "An attention design in which multiple query heads share one set of key and value vectors. A head is a parallel attention computation. Sharing reduces the amount of data saved for past tokens.",
        "gqa",
      ],
    ],
  ],
  [
    "Language generation",
    [
      [
        "LLM",
        "A large language model is a neural network trained on extensive language data to estimate patterns in sequences of tokens. A generative LLM predicts a distribution of possible continuations and repeatedly chooses a next token.",
        "large-language-model",
      ],
      [
        "Pretraining",
        "The initial training stage that develops broadly useful representations before task-specific adaptation. Language models often learn by predicting missing or upcoming text across a large corpus.",
        "pre-training",
      ],
      [
        "Next-token prediction",
        "The task of estimating the probability of each possible token given preceding tokens. Training compares these predictions with the continuation in the original text.",
        "causal-language-model",
      ],
      [
        "Logits",
        "Unnormalized numerical scores, one per possible outcome. Higher scores indicate greater relative preference. A score can be negative and does not itself represent a probability.",
        "logits",
      ],
      [
        "Softmax",
        "A function that exponentiates each score and divides it by the sum of all exponentiated scores. Its outputs are positive and sum to one, so they can represent probabilities.",
        "softmax",
      ],
      [
        "Temperature",
        "A positive number used to divide logits before softmax. Values below one favor high-scoring choices more strongly. Values above one make probabilities more even.",
        "temperature",
      ],
      [
        "Sampling",
        "A random draw from a probability distribution. If “blue” has probability 0.7, it should be chosen about 70% of the time over many independent draws from that same distribution.",
        "decode",
      ],
      [
        "Top-p sampling",
        "Also called nucleus sampling. Keep the smallest set of highest-probability tokens whose probabilities add up to at least p, rescale their probabilities to sum to one, then draw a token.",
        "top",
      ],
      [
        "Greedy decoding",
        "A generation rule that always takes the most likely next token. The best immediate choice can lead to a less likely complete sentence.",
        "decode",
      ],
      [
        "Inference",
        "Running a trained model on new inputs to obtain predictions. In text generation this includes processing the prompt and producing subsequent tokens, usually with fixed parameters.",
        "inference",
      ],
    ],
  ],

  [
    "Model refinement",
    [
      [
        "Fine-tuning",
        "Continuing training from an existing model on selected data to improve a particular capability or behavior. All weights or only a small subset may change.",
        "fine-tuning",
      ],
      [
        "Instruction tuning",
        "Supervised fine-tuning on examples that pair instructions with desired replies. The examples teach a model how to respond to requests across tasks.",
        "instruction-tuning",
      ],
      [
        "LoRA",
        "Low-rank adaptation freezes a weight matrix and learns a correction expressed as the product of two smaller matrices. Their shared inner dimension, the rank, controls the number of trainable parameters.",
        "low-rank-adaptability-lora",
      ],
      [
        "QLoRA",
        "Quantized low-rank adaptation trains LoRA adapters while keeping a base model frozen in 4-bit storage. Computations use higher precision where needed, reducing memory for the base weights.",
        "qlora",
      ],
      [
        "Distillation",
        "Training a student to reproduce a teacher’s behavior. The student can learn from output probabilities, complete generated answers or intermediate representations. A smaller student may cost less to run.",
        "distillation",
      ],
      [
        "Preference data",
        "Examples recording which response is preferred for a given prompt. Judgments can come from people or automated comparisons and may reflect criteria such as correctness or clarity.",
        "dpo",
      ],
      [
        "Reward model",
        "A model trained to assign a numerical score to an output given its input. In preference learning, the goal is often to score preferred responses above rejected ones.",
        "rm",
      ],
      [
        "Reinforcement learning",
        "A learning framework where an agent selects actions and receives rewards. It adjusts its decision rule, called a policy, to increase expected cumulative reward.",
        "reinforcement-learning-rl",
      ],
      [
        "RLHF",
        "Reinforcement learning from human feedback uses human judgments to shape a policy. A common recipe fits a reward model to response rankings and then optimizes a language model against that score.",
        "reinforcement-learning-from-human-feedback-rlhf",
      ],
      [
        "DPO",
        "Direct preference optimization adjusts a model to favor chosen responses over rejected ones relative to a reference model. The training objective uses preference pairs directly, avoiding a separate reward-model training stage.",
        "dpo",
      ],
      [
        "GRPO",
        "Group relative policy optimization is a reinforcement learning method that compares rewards across several responses to the same prompt. Group statistics provide a baseline for deciding which responses to reinforce.",
        "grpo",
      ],
      [
        "Verifier",
        "A rule or learned model that checks whether a proposed solution satisfies a criterion. A verifier might run unit tests, compare a numerical result with an answer key or judge a worked solution.",
        "verify",
      ],
    ],
  ],
  [
    "Efficiency & memory",
    [
      [
        "Quantization",
        "Mapping numerical values to a smaller set of representable levels. Model weights, intermediate activations or cached vectors can use fewer bits, often at the cost of some numerical error.",
        "quantization",
      ],
      [
        "Pruning",
        "A compression technique that removes or masks selected weights, channels or larger structures. Actual savings depend on storing and processing the remaining structure efficiently.",
        "prune",
      ],
      [
        "Model size",
        "Here, the bytes needed to store a model’s parameters. An 8-billion-parameter model at two bytes per parameter needs about 16 GB for raw weights, before temporary working memory.",
        "memory",
      ],
      [
        "KV cache",
        "A key–value cache retains the key and value vectors computed for earlier tokens at each attention layer. During generation, new queries reuse them instead of recomputing past projections.",
        "cache",
      ],
      [
        "Cache quantization",
        "A technique that encodes cached keys and values at lower numerical precision. It reduces memory per token and can introduce approximation error when attention reads those vectors.",
        "kivi",
      ],
      [
        "FlashAttention",
        "An algorithm that partitions attention into small blocks and combines partial results using a running normalization. It avoids storing the entire attention matrix in slow memory while computing the same mathematical result.",
        "flash",
      ],
      [
        "Speculative decoding",
        "A decoding method that proposes several tokens cheaply and checks them together using a target model. Carefully designed acceptance and correction rules preserve the target distribution.",
        "spec",
      ],
      [
        "Batching",
        "Combining multiple inputs into a shared model execution. Continuous batching lets completed requests leave and new requests join between generation steps.",
        "batching",
      ],
      [
        "Throughput",
        "The amount of work completed per unit of time. For a language model server it can mean total output tokens generated per second across all users.",
        "through",
      ],
      [
        "Latency",
        "Elapsed time between a request and a specified result. Time to the first token measures how long a reply takes to start, while end-to-end latency includes the entire response.",
        "latency",
      ],
      [
        "GPU memory",
        "Memory available to a graphics processing unit for weights, temporary activations, caches and other working data. Training also needs gradients and often additional optimizer state.",
        "memory",
      ],
    ],
  ],
  [
    "Evaluation",
    [
      [
        "Evaluation",
        "A procedure for measuring how well a model meets a goal. It specifies examples, how predictions are collected, how they are scored and how scores are summarized.",
        "evaluation",
      ],
      [
        "Validation set",
        "A held-out subset used during development to select settings, compare checkpoints or decide when to stop training. Repeated tuning can make results on this subset optimistic.",
        "validation-set",
      ],
      [
        "Test set",
        "Examples reserved for a final assessment after development decisions are made. Keeping them out of training and tuning helps estimate performance on unseen data.",
        "test-set",
      ],
      [
        "Generalization",
        "The ability to perform well on previously unseen examples from the intended use setting. A model can memorize training answers yet fail to generalize.",
        "generalization",
      ],
      [
        "Overfitting",
        "Learning patterns specific to the training sample that fail to carry over to new examples. A common sign is falling training loss alongside rising validation loss.",
        "overfitting",
      ],
      [
        "Regularization",
        "Methods that constrain or influence learning to improve performance on unseen data. Examples include penalizing large weights and applying noise during training.",
        "regularization",
      ],
      [
        "Dropout",
        "A training technique that randomly sets some activation values to zero on each pass. Standard dropout rescales the remaining activations and is switched off for ordinary inference.",
        "dropout-regularization",
      ],
      [
        "Accuracy",
        "The number of correct predictions divided by the number evaluated. High accuracy can be misleading when one category dominates the dataset.",
        "accuracy",
      ],
      [
        "Perplexity",
        "The exponential of the mean negative log probability assigned to observed tokens, using natural logarithms. Lower values mean the text was easier to predict. Comparisons require compatible tokenization and evaluation data.",
        "perplexity",
      ],
      [
        "Hallucination",
        "Generated content that conflicts with known facts or lacks support in the source it claims to describe. A fluent response can still contain invented names, quotes or references.",
        "hallucination",
      ],
      [
        "Benchmark",
        "A standardized task or suite with specified data, evaluation rules and metrics. Results are comparable only when systems follow compatible versions and conditions.",
        "bench",
      ],
    ],
  ],
] as const;
export const nodes = catalog.flatMap(([group, items], g) =>
  items.map(([name, definition, key]) => {
    const url =
      resources[key] ??
      "https://developers.google.com/machine-learning/glossary#" + key;
    const source = url.includes("arxiv.org")
      ? "Original paper · arXiv"
      : url.includes("#")
        ? "Google ML Glossary"
        : new URL(url).hostname.replace(/^www\./, "");
    return { name, definition, group, g, url, source };
  }),
);
export const index = new Map<string, (typeof nodes)[number]>(
  nodes.map((n) => [n.name, n]),
);

type Edge = {
  from: string;
  to: string;
  verb: string;
  detail: string;
  direction?: "both" | "none" | "one";
};
export const edges: Edge[] = [
  {
    from: "Key",
    to: "Value",
    direction: "none",
    verb: "paired per position",
    detail:
      "Each source position contributes a matching key and a content vector. They are stored together because attention needs both. Neither vector produces the other.",
  },
  {
    from: "Validation set",
    to: "Test set",
    direction: "none",
    verb: "distinct held-out splits",
    detail:
      "Both contain examples withheld from training. The validation split guides development choices, while a separate test split measures the final result. Neither split is derived from the other.",
  },
  {
    from: "Throughput",
    to: "Latency",
    direction: "none",
    verb: "service trade-off",
    detail:
      "These measurements describe different aspects of the same service. Larger batches can raise overall output while making an individual wait longer. The two metrics do not determine each other.",
  },
  {
    from: "Data cleaning",
    verb: "can improve",
    to: "Dataset",
    detail:
      "Removing accidental duplicates keeps one example from counting many times. Checking suspect labels can also prevent the model from learning incorrect associations.",
  },
  {
    from: "Dataset",
    verb: "contains",
    to: "Features",
    detail:
      "A row describing a sale might include area, age and sale price. If the goal is to predict price, area and age become input features.",
  },
  {
    from: "Dataset",
    verb: "can include",
    to: "Labels",
    detail:
      "When past outcomes are known, they can be stored beside the inputs. In a collection of medical images, a reviewed finding could serve as the label.",
  },
  {
    from: "Labels",
    verb: "guide",
    to: "Supervised learning",
    detail:
      "Each training prediction is compared with its paired target. The mismatch gives the learning algorithm a signal about which adjustments would improve future predictions.",
  },
  {
    from: "Features",
    verb: "feed",
    to: "Classification",
    detail:
      "A spam filter might use the sender’s domain and the frequency of certain words. It combines those clues to estimate which category fits.",
  },
  {
    from: "Features",
    verb: "feed",
    to: "Regression",
    detail:
      "An estimate of a home’s value can depend on area and location. Changes in those inputs can shift the predicted price by a numerical amount.",
  },
  {
    from: "Supervised learning",
    verb: "can solve",
    to: "Classification",
    detail:
      "When targets are categories, training examples show which inputs belong to each class. The learned decision rule can assign a class to a new example.",
  },
  {
    from: "Supervised learning",
    verb: "can solve",
    to: "Regression",
    detail:
      "When the targets are quantities, a training penalty can grow with the size of the numerical miss. This lets the learner distinguish a small error from a large one.",
  },
  {
    from: "Unsupervised learning",
    verb: "includes",
    to: "Clustering",
    detail:
      "Clustering uses similarities among the inputs themselves. For example, it can group articles by topic without being given topic names in advance.",
  },
  {
    from: "Clustering",
    verb: "can use",
    to: "Embeddings",
    detail:
      "An embedding can turn each document into a point. A clustering algorithm can then group nearby points to reveal recurring themes.",
  },
  {
    from: "Dataset",
    verb: "supplies examples for",
    to: "Self-supervision",
    detail:
      "Raw text provides both sides of a learning example. From “a cat sleeps,” the system can construct “a cat” as the prompt and “sleeps” as its target.",
  },
  {
    from: "Machine learning",
    verb: "includes",
    to: "Supervised learning",
    detail:
      "The experience here consists of examples paired with answers. Comparing predictions with those answers lets the system improve without a programmer writing each decision rule.",
  },
  {
    from: "Machine learning",
    verb: "includes",
    to: "Unsupervised learning",
    detail:
      "Here the experience is a set of inputs without supplied target answers. Structure in those examples can reveal groups or useful lower-dimensional representations.",
  },
  {
    from: "Machine learning",
    verb: "includes",
    to: "Reinforcement learning",
    detail:
      "In this setting, experience consists of actions and their consequences. A delayed reward can teach a system which earlier choices helped reach a goal.",
  },
  {
    from: "Machine learning",
    verb: "can use a",
    to: "Neural network",
    detail:
      "A network supplies an adjustable function. A training algorithm uses examples to find settings that make the function useful for a particular task.",
  },
  {
    from: "Neural network",
    verb: "contains",
    to: "Weights",
    detail:
      "A neuron combines incoming numbers by multiplying them by learned coefficients and adding the results. In a layer, those coefficients are often stored in a matrix.",
  },
  {
    from: "Cross-entropy",
    verb: "is a type of",
    to: "Loss",
    detail:
      "If the correct token gets probability 0.9, its penalty is about 0.11. At probability 0.1 the penalty is about 2.30. Confident mistakes therefore cost much more.",
  },
  {
    from: "Loss",
    verb: "is differentiated by",
    to: "Backpropagation",
    detail:
      "The final penalty is the starting point for a backward calculation. Following the operations that produced it reveals which earlier quantities influenced the error.",
  },

  {
    from: "Backpropagation",
    verb: "computes a",
    to: "Gradient",
    detail:
      "The chain rule combines local derivatives along paths through the network. The result tells the optimizer how sensitive the loss is to each weight.",
  },
  {
    from: "Gradient",
    verb: "guides",
    to: "Gradient descent",
    detail:
      "A gradient points toward the steepest local increase in loss. Reversing that direction gives a way downhill for a sufficiently small step.",
  },
  {
    from: "Gradient descent",
    verb: "updates",
    to: "Weights",
    detail:
      "If a weight is 2, its gradient is 3 and the learning rate is 0.1, a basic update subtracts 0.3 and leaves the weight at 1.7.",
  },
  {
    from: "Learning rate",
    verb: "scales steps in",
    to: "Gradient descent",
    detail:
      "Holding the gradient fixed, doubling the learning rate doubles a plain descent step. Larger steps can cover ground faster but may jump over a minimum.",
  },
  {
    from: "AdamW",
    verb: "adapts steps in",
    to: "Gradient descent",
    detail:
      "Rather than using only the current derivative, AdamW tracks recent gradients and their squared sizes. This lets coordinates with different histories receive differently scaled steps.",
  },
  {
    from: "AdamW",
    verb: "applies",
    to: "Regularization",
    detail:
      "The weight-decay part shrinks selected weights a little at each update. This pressure against large coefficients can help the model generalize.",
  },
  {
    from: "Batch",
    verb: "helps estimate a",
    to: "Gradient",
    detail:
      "Computing a derivative over every training example at each step is expensive. Averaging over a random subset gives a cheaper, noisier estimate.",
  },
  {
    from: "Dataset",
    verb: "can be split into a",
    to: "Batch",
    detail:
      "A data loader can shuffle the collection and deliver 32 examples at a time. Each group can be processed together instead of loading the whole collection onto the device.",
  },
  {
    from: "Epoch",
    verb: "covers one pass over a",
    to: "Dataset",
    detail:
      "One epoch accounts for one full pass. Training a model for three epochs on 1,000 examples exposes it to 3,000 example presentations under simple full passes.",
  },
  {
    from: "Weights",
    verb: "training feedback",
    direction: "both",
    to: "Loss",
    detail:
      "A weight changes the signal sent to later layers. That can change the final probabilities, which changes how strongly the correct answer is penalized. In the other direction, the gradient of that loss guides the next change to the weights through the optimizer.",
  },
  {
    from: "Tokenization",
    verb: "produces",
    to: "Tokens",
    detail:
      "A tokenizer applies its learned or fixed splitting rules to text. “Playing” could be one piece or split into “play” and “ing,” depending on the tokenizer.",
  },
  {
    from: "Vocabulary",
    verb: "defines available",
    to: "Tokens",
    detail:
      "The tokenizer looks up each piece in its inventory to obtain a numerical ID. A word outside the inventory may require several smaller pieces.",
  },
  {
    from: "Tokens",
    verb: "are mapped to",
    to: "Embeddings",
    detail:
      "A token ID acts like a row number in a learned table. Retrieving that row gives the model a numerical representation it can transform.",
  },
  {
    from: "Embeddings",
    verb: "encode each item as a",
    to: "Vector",
    detail:
      "A single embedding can have hundreds or thousands of coordinates. Together those numbers locate an item in a space where distances or directions can be useful.",
  },
  {
    from: "Vector",
    verb: "can be compared using",
    to: "Cosine similarity",
    detail:
      "Divide the dot product by the lengths of both vectors. This removes the effect of overall magnitude, so [1, 2] and [2, 4] receive similarity 1.",
  },
  {
    from: "Cosine similarity",
    verb: "can rank results in",
    to: "Semantic search",
    detail:
      "Encode the question and each candidate passage in the same space, then sort by alignment. A higher cosine score suggests a closer match for suitably trained embeddings.",
  },
  {
    from: "Embeddings",
    verb: "support",
    to: "Semantic search",
    detail:
      "Training on related texts can bring paraphrases close together. A search for “repair a bike” can then retrieve a passage that says “fix a bicycle.”",
  },
  {
    from: "Position encoding",
    verb: "adds order information to",
    to: "Transformer",
    detail:
      "The same words in a different order can reverse a meaning. Position signals help a transformer distinguish “cats chase dogs” from “dogs chase cats.”",
  },
  {
    from: "Context window",
    verb: "limits the number of",
    to: "Tokens",
    detail:
      "A total budget of 8,192 tokens with 6,000 already used leaves at most 2,192 additional positions, assuming no other overhead or sliding window.",
  },
  {
    from: "Embeddings",
    verb: "feed a",
    to: "Transformer",
    detail:
      "The first block expects vectors at each position. Looking up a vector for every token creates the sequence it can process.",
  },
  {
    from: "Transformer",
    verb: "is a kind of",
    to: "Neural network",
    detail:
      "Its blocks contain layers with learned parameters and nonlinear operations. Those parameters can be trained by backpropagation just like other neural networks.",
  },
  {
    from: "Transformer",
    verb: "uses",
    to: "Attention",
    detail:
      "Attention lets information move between positions. While processing “it” in a sentence, a head may draw information from a noun mentioned earlier.",
  },
  {
    from: "Query",
    verb: "is compared with a",
    to: "Key",
    detail:
      "A dot product measures how well the current request aligns with a stored key. A larger score generally leads to more weight after scaling and normalization.",
  },
  {
    from: "Attention",
    verb: "combines each",
    to: "Value",
    detail:
      "If two positions receive weights 0.8 and 0.2, the result contains 0.8 times the first value plus 0.2 times the second. The values carry the content being combined.",
  },
  {
    from: "Query",
    verb: "helps compute",
    to: "Attention",
    detail:
      "Each receiving position produces its own query. Two positions looking at the same stored text can therefore put emphasis on different words.",
  },
  {
    from: "Key",
    verb: "helps compute",
    to: "Attention",
    detail:
      "A key is the part of a source representation used for matching. Different keys can give the same query different scores even before the value vectors are read.",
  },
  {
    from: "Causal mask",
    verb: "restricts",
    to: "Attention",
    detail:
      "During training, the entire text can be present at once. Blocking scores for future positions stops the model from reading the answer it must predict.",
  },
  {
    from: "Transformer",
    verb: "typically includes a",
    to: "Feed-forward layer",
    detail:
      "After information moves between tokens, a separate network can transform the combined features within each token. Its parameters are shared across positions.",
  },
  {
    from: "Residual connection",
    verb: "carries signals across a",
    to: "Transformer",
    detail:
      "Adding the input back after a block lets earlier information pass through directly. This also gives gradients a shorter route through a deep stack.",
  },
  {
    from: "Mixture of experts",
    verb: "can replace a dense",
    to: "Feed-forward layer",
    detail:
      "Instead of applying one shared transformation to every position, a sparse layer routes each token to a few alternative networks and combines their outputs.",
  },
  {
    from: "Router",
    verb: "selects blocks in",
    to: "Mixture of experts",
    detail:
      "For each token the router scores the available experts, keeps the highest-ranked ones and usually weights their contributions. Different tokens can activate different subsets.",
  },
  {
    from: "Grouped-query attention",
    verb: "is a form of",
    to: "Attention",
    detail:
      "Several query heads still compute their own attention scores, but they read matching information and content from a shared set of key and value heads.",
  },
  {
    from: "Grouped-query attention",
    verb: "can shrink the",
    to: "KV cache",
    detail:
      "With 32 query heads and 8 key–value heads, four queries share each stored pair. At fixed head width, layers and precision the raw cache is one quarter of a 32-pair design.",
  },
  {
    from: "Attention",
    verb: "often uses",
    to: "Softmax",
    detail:
      "The scores for a query can be any real numbers. Softmax converts them into nonnegative weights that sum to one across the allowed source positions.",
  },
  {
    from: "Transformer",
    verb: "commonly powers an",
    to: "LLM",
    detail:
      "Many generative language models stack transformer decoder blocks. The last block’s representation is converted into scores for the vocabulary.",
  },
  {
    from: "Pretraining",
    verb: "builds a base",
    to: "LLM",
    detail:
      "Repeated prediction across varied text adjusts billions of parameters. The resulting checkpoint supplies broad language patterns before any instruction-specific training.",
  },
  {
    from: "Self-supervision",
    verb: "often drives",
    to: "Pretraining",
    detail:
      "Instead of commissioning labels for every sentence, a training pipeline creates targets from the text. This allows very large collections to provide learning signals.",
  },
  {
    from: "Pretraining",
    verb: "often uses",
    to: "Next-token prediction",
    detail:
      "Shifting the target sequence forward one position gives a target for each eligible input position. One sentence can therefore supply many prediction exercises.",
  },
  {
    from: "LLM",
    verb: "can perform",
    to: "Next-token prediction",
    detail:
      "Given a prefix, a generative language model assigns chances to possible continuations. After a token is chosen, it becomes part of the prefix for the next prediction.",
  },
  {
    from: "Next-token prediction",
    verb: "is often trained with",
    to: "Cross-entropy",
    detail:
      "The actual next token is known in training text. Its negative log probability becomes the cost, encouraging the model to assign more mass to observed continuations.",
  },
  {
    from: "Next-token prediction",
    verb: "produces",
    to: "Logits",
    detail:
      "The output layer projects a hidden vector into one score for each vocabulary entry. These raw scores can be ranked or turned into probabilities.",
  },
  {
    from: "Logits",
    verb: "are converted by",
    to: "Softmax",
    detail:
      "Adding the same constant to all scores leaves the probabilities unchanged. What matters is the difference between scores after the exponential transformation.",
  },
  {
    from: "Temperature",
    verb: "rescales",
    to: "Logits",
    detail:
      "Dividing scores by 0.5 doubles the gaps between them. Softmax then concentrates more probability on the highest scores, making random outputs less varied.",
  },
  {
    from: "Softmax",
    verb: "provides probabilities for",
    to: "Sampling",
    detail:
      "A random draw needs a valid probability distribution. Softmax creates one from arbitrary scores so a token with twice the probability is twice as likely to be drawn.",
  },
  {
    from: "Sampling",
    verb: "can use",
    to: "Top-p sampling",
    detail:
      "Suppose tokens have probabilities 0.6, 0.3 and 0.1. With p set to 0.85, the first two cross the threshold. The final draw uses only those two choices.",
  },
  {
    from: "Greedy decoding",
    verb: "takes the maximum of",
    to: "Logits",
    detail:
      "The largest logit also has the highest softmax probability. A greedy decoder can therefore choose its index directly without drawing a random number.",
  },
  {
    from: "Sampling",
    verb: "generation loop",
    direction: "both",
    to: "Tokens",
    detail:
      "Each draw returns a vocabulary ID. Appending that ID changes the context, so the next draw usually comes from a different distribution.",
  },
  {
    from: "LLM",
    verb: "is used during",
    to: "Inference",
    detail:
      "The saved parameters are used to process a prompt and calculate predictions. Generating an ordinary answer requires no optimizer step.",
  },
  {
    from: "Inference",
    verb: "can use",
    to: "Greedy decoding",
    detail:
      "When a repeatable local choice is preferred, the decoder can take the highest-scoring option at every step. Ties and implementation details can still matter.",
  },
  {
    from: "Inference",
    verb: "can use",
    to: "Sampling",
    detail:
      "A server can draw a continuation instead of always taking the maximum. This lets the same prompt produce different plausible responses without changing the network.",
  },
  {
    from: "LLM",
    verb: "can be adapted by",
    to: "Fine-tuning",
    detail:
      "A general model can practice on examples from a narrower domain. A support team might use resolved tickets to teach a particular format for replies.",
  },
  {
    from: "Fine-tuning",
    verb: "can follow",
    to: "Pretraining",
    detail:
      "Starting with an existing checkpoint preserves much of the broad language knowledge already learned. The next training phase can spend its examples on a specific task.",
  },

  {
    from: "Instruction tuning",
    verb: "is a form of",
    to: "Fine-tuning",
    detail:
      "The training pairs show both a request and a desirable response. Learning to predict the response teaches how to follow a request instead of merely continuing its wording.",
  },
  {
    from: "LoRA",
    verb: "reduces trainable parameters in",
    to: "Fine-tuning",
    detail:
      "A 4,096 by 4,096 matrix contains over 16 million numbers. A rank-8 correction uses two thin matrices with only 65,536 trainable numbers for that layer.",
  },
  {
    from: "QLoRA",
    verb: "uses",
    to: "LoRA",
    detail:
      "The new behavior lives in low-rank matrices. Gradients pass through the computation involving the frozen base so the adapter can learn without changing the original weights.",
  },
  {
    from: "QLoRA",
    verb: "uses",
    to: "Quantization",
    detail:
      "Storing the frozen model in four-bit form reduces memory pressure. The adapter still uses higher precision so the training updates can be represented more accurately.",
  },
  {
    from: "LLM",
    verb: "can teach via",
    to: "Distillation",
    detail:
      "A strong model can generate demonstrations for many prompts. The student then learns to reproduce the examples, including response structure and reasoning patterns.",
  },
  {
    from: "Distillation",
    verb: "can use teacher",
    to: "Logits",
    detail:
      "A teacher’s scores can be softened into probabilities. Matching this distribution communicates which alternatives were plausible, even when the winning answer was obvious.",
  },
  {
    from: "Distillation",
    verb: "can reduce",
    to: "Model size",
    detail:
      "A smaller student can approximate some functions of a larger teacher. Deployment only needs the student when the teacher is used exclusively for training.",
  },
  {
    from: "Preference data",
    verb: "can train a",
    to: "Reward model",
    detail:
      "For the same prompt, compare a preferred reply with a rejected one. Adjust the scoring function until it tends to give the preferred reply the higher score.",
  },
  {
    from: "Preference data",
    verb: "feeds",
    to: "DPO",
    detail:
      "Each comparison specifies which reply to favor. DPO increases the chosen reply’s relative likelihood against the rejected reply, accounting for the reference model’s original preferences.",
  },
  {
    from: "Reward model",
    verb: "can score replies in",
    to: "RLHF",
    detail:
      "Human review of every generated reply is costly. A learned judge can approximate those preferences repeatedly during training, though an imperfect judge can be exploited.",
  },
  {
    from: "RLHF",
    verb: "is a form of",
    to: "Reinforcement learning",
    detail:
      "Generating a response is treated as a sequence of actions. Feedback derived from people provides a reward that guides which behaviors become more likely.",
  },
  {
    from: "GRPO",
    verb: "is a method for",
    to: "Reinforcement learning",
    detail:
      "Several candidate answers compete within a group. Responses above the group baseline receive a positive advantage, while weaker ones can be discouraged.",
  },
  {
    from: "Verifier",
    verb: "can supply rewards for",
    to: "GRPO",
    detail:
      "A checker can score six answers to the same arithmetic problem. If two pass, their rewards stand above the group average and give a relative training signal.",
  },
  {
    from: "Reinforcement learning",
    verb: "can refine an",
    to: "LLM",
    detail:
      "A model can generate possible solutions, receive scores and update the probabilities of its actions. This is useful when checking a final result is easier than writing a complete demonstration.",
  },
  {
    from: "DPO",
    verb: "is a form of",
    to: "Fine-tuning",
    detail:
      "Training begins with an existing policy and changes its parameters using pairs of preferred and rejected answers. The preference objective replaces ordinary imitation of a single answer.",
  },
  {
    from: "Quantization",
    verb: "can compress",
    to: "Weights",
    detail:
      "A block of floating-point coefficients can be represented by small integer codes plus a shared scale. Multiplying by that scale reconstructs approximate values when needed.",
  },
  {
    from: "Quantization",
    verb: "can reduce",
    to: "Model size",
    detail:
      "For 8 billion weights, going from 16 bits to 4 reduces raw storage from 16 GB to 4 GB. Scales, metadata and uncompressed layers add overhead.",
  },
  {
    from: "Pruning",
    verb: "can remove",
    to: "Weights",
    detail:
      "An algorithm might mask coefficients near zero or remove entire channels. Masking alone leaves the original dense storage intact unless the system exploits the sparsity.",
  },
  {
    from: "Model size",
    verb: "affects required",
    to: "GPU memory",
    detail:
      "If a model occupies 16 GB and stays entirely on one GPU, the device must fit those weights plus working memory. Splitting layers across devices changes the per-device requirement.",
  },
  {
    from: "KV cache",
    verb: "can retain a",
    to: "Key",
    detail:
      "A previously computed key remains available for comparison with each new query. For causal attention, appending a later token leaves earlier positions’ representations unchanged.",
  },
  {
    from: "KV cache",
    verb: "can retain a",
    to: "Value",
    detail:
      "Once a query has scored earlier keys, the attention calculation needs their paired values. Caching those vectors saves the work of producing them again.",
  },
  {
    from: "KV cache",
    verb: "can speed up",
    to: "Inference",
    detail:
      "Only the new token needs new key and value projections at each step. A long history still takes time to read, so caching does not make generation constant-cost.",
  },
  {
    from: "KV cache",
    verb: "often occupies",
    to: "GPU memory",
    detail:
      "Keeping past vectors beside the computation avoids transferring them on every step. Longer conversations and more simultaneous users grow that memory requirement.",
  },
  {
    from: "Cache quantization",
    verb: "compresses the",
    to: "KV cache",
    detail:
      "At fixed shape, reducing each stored number from 16 to 8 bits roughly halves the raw payload. Scale factors and any recent high-precision region reduce the actual savings.",
  },
  {
    from: "Cache quantization",
    verb: "is a form of",
    to: "Quantization",
    detail:
      "The same idea of encoding many possible values with fewer levels is applied to temporary attention state. The original model weights can stay unchanged.",
  },
  {
    from: "FlashAttention",
    verb: "computes",
    to: "Attention",
    detail:
      "It processes blocks of queries, keys and values and updates a running normalization. This computes the attention result without writing the full matrix to external memory.",
  },
  {
    from: "FlashAttention",
    verb: "can increase",
    to: "Throughput",
    detail:
      "Moving fewer large intermediate arrays can leave the processor less time waiting for memory. Gains depend on sequence length, hardware and the rest of the workload.",
  },
  {
    from: "Speculative decoding",
    verb: "can reduce",
    to: "Latency",
    detail:
      "A draft model can propose several tokens while the target checks them in a single parallel pass. Savings depend on how many proposals are accepted and the cost of drafting.",
  },
  {
    from: "Batching",
    verb: "can improve",
    to: "Throughput",
    detail:
      "Several users’ tokens can share one read of a large weight matrix. Better use of parallel hardware can raise total tokens produced per second.",
  },
  {
    from: "Batching",
    verb: "can increase",
    to: "Latency",
    detail:
      "Waiting to fill a batch can delay the first reply. Large batches can also make each generation step slower even when the server completes more total work.",
  },
  {
    from: "Inference",
    verb: "can use",
    to: "Batching",
    detail:
      "The server groups requests into a shared computation, keeping their inputs and any cached history separate. It can return each output to the correct user.",
  },
  {
    from: "Inference",
    verb: "can use",
    to: "Speculative decoding",
    detail:
      "The decoding loop changes at serving time. A proposal mechanism and a verification pass can accelerate generation without updating the target model’s weights.",
  },
  {
    from: "Validation set",
    verb: "supports",
    to: "Evaluation",
    detail:
      "During development, compare candidate models on examples they did not train on. These scores help choose a checkpoint before the final test.",
  },
  {
    from: "Test set",
    verb: "helps estimate",
    to: "Generalization",
    detail:
      "If examples were held back from both training and model selection, success on them provides evidence about performance on similar new data.",
  },
  {
    from: "Evaluation",
    verb: "can use a",
    to: "Test set",
    detail:
      "Freeze development decisions first, then run the final scoring procedure. Repeatedly changing settings after seeing test results would weaken the independence of that test.",
  },
  {
    from: "Evaluation",
    verb: "can detect",
    to: "Hallucination",
    detail:
      "An evaluator can break a response into factual claims and compare each with trusted evidence. A correct writing style alone cannot establish factual support.",
  },
  {
    from: "Evaluation",
    verb: "can use a",
    to: "Benchmark",
    detail:
      "A standardized task fixes examples and scoring rules so differences between models are easier to interpret. Check whether the task resembles the intended use.",
  },
  {
    from: "Evaluation",
    verb: "can measure",
    to: "Accuracy",
    detail:
      "When each example has a known correct answer, counting correct outputs gives a simple score. For imbalanced data, also examine performance by category.",
  },
  {
    from: "Classification",
    verb: "can be scored by",
    to: "Accuracy",
    detail:
      "Compare each predicted category with its reference label. A classifier with 92 matches out of 100 has 92% accuracy, even if the eight misses are concentrated in one class.",
  },
  {
    from: "Cross-entropy",
    verb: "can yield",
    to: "Perplexity",
    detail:
      "For mean cross-entropy measured in natural log units, take e to that power. A mean loss of about 0.693 corresponds to perplexity 2.",
  },
  {
    from: "Perplexity",
    verb: "can assess",
    to: "Next-token prediction",
    detail:
      "A model that consistently gives higher probability to the observed continuation gets lower perplexity. This measures predictive fit rather than factual reliability.",
  },
  {
    from: "Overfitting",
    verb: "can hurt",
    to: "Generalization",
    detail:
      "A model might memorize an accidental link between a photo background and a label. When the background changes, that shortcut stops working.",
  },
  {
    from: "Regularization",
    verb: "can limit",
    to: "Overfitting",
    detail:
      "Penalizing overly large coefficients or injecting training noise can discourage reliance on accidental details. Too much constraint can also prevent useful learning.",
  },
  {
    from: "Dropout",
    verb: "is a form of",
    to: "Regularization",
    detail:
      "Randomly hiding some intermediate signals makes it harder for a prediction to depend on any one of them. This can encourage useful information to spread across multiple units.",
  },
  {
    from: "Validation set",
    verb: "can reveal",
    to: "Overfitting",
    detail:
      "If training error keeps falling while error on held-out examples rises, the model may be fitting peculiarities of the training data. An earlier checkpoint may perform better.",
  },
  {
    from: "LLM",
    verb: "can produce a",
    to: "Hallucination",
    detail:
      "A likely continuation can include an invented citation because the prediction objective rewards plausible text. Checking the citation against a real source tests a different property.",
  },
  {
    from: "Benchmark",
    verb: "can test an",
    to: "LLM",
    detail:
      "A fixed collection of prompts can probe capabilities such as coding or reading comprehension. Scores depend on prompting, scoring rules and whether the model has seen the examples before.",
  },
];
