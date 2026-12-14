import { index } from "./concepts";
const chapters = [
  [
    "Learn from examples",
    "Distinguish the inputs, the target and the data used for learning.",
    "What supplies the desired answer in a supervised training example?",
    "An input feature",
    "The target label",
    1,
    "The label supplies the target. Features provide the information used to predict it.",
  ],
  [
    "Choose a task",
    "Match the kind of answer you need to the kind of feedback you have.",
    "Which method discovers groups in data without predefined categories?",
    "Clustering",
    "Regression",
    0,
    "You want groups that emerge from examples. Regression would need a numerical quantity to predict.",
  ],
  [
    "Test what transfers",
    "Separate learning from testing before investing in a complicated model.",
    "Which examples should stay untouched while you choose settings?",
    "Validation set",
    "Test set",
    1,
    "Use validation to make choices. Save the test data for an independent final estimate.",
  ],
  [
    "Build a predictor",
    "Follow the numbers from an input through a prediction to a single penalty.",
    "A classifier gives the right label a tiny probability. What happens to cross-entropy?",
    "It rises",
    "It falls",
    0,
    "The penalty is the negative logarithm of the correct answer’s probability. Confident mistakes cost more.",
  ],
  [
    "Improve the predictor",
    "Trace one learning cycle from an error to the next set of weights.",
    "What changes weights after backpropagation calculates derivatives?",
    "An epoch",
    "An optimizer step",
    1,
    "An epoch counts passes through data. An optimizer uses derivatives to decide the update.",
  ],
  [
    "Represent language",
    "Turn text into numbers, then use their geometry to find related meaning.",
    "Two phrases use different words. Why might a search still match them?",
    "Their learned vectors point in similar directions",
    "Their token IDs must be consecutive",
    0,
    "Token IDs are lookup addresses. Learned representations can carry meaning across different words.",
  ],
  [
    "Connect words in context",
    "Follow how a word looks back at earlier words and gathers useful information.",
    "What provides the content that an attention head actually combines?",
    "Keys",
    "Values",
    1,
    "A query matches keys to assign weights. Those weights determine how much of each value reaches the output.",
  ],
  [
    "Train a language model",
    "Put the blocks together and see how ordinary text becomes a training exercise.",
    "Where does the target for predicting the next word come from?",
    "The text itself",
    "The router selects a correct word",
    0,
    "A later token is hidden from earlier positions and serves as their answer. A router selects processing blocks.",
  ],
  [
    "Generate and check text",
    "Follow a reply from scores to words, then ask what the scores can tell you.",
    "Does low perplexity guarantee a factual reply?",
    "Yes, likely text is verified",
    "No, plausible text can still be false",
    1,
    "Perplexity measures predictive fit to text. Factual claims need evidence.",
  ],
  [
    "Adapt a model",
    "Pick a way to teach a model a skill or transfer that skill to a smaller model.",
    "Which method teaches a smaller model to imitate a teacher?",
    "Distillation",
    "Pruning",
    0,
    "Distillation provides teacher outputs as learning targets. Pruning removes parts of a model.",
  ],
  [
    "Learn from feedback",
    "Compare learning from demonstrations, ranked replies and checkable outcomes.",
    "Which method directly trains on a preferred and a rejected answer without first fitting a separate reward model?",
    "RLHF with a learned judge",
    "DPO",
    1,
    "DPO uses the preference pair in its objective. A reward-model pipeline first learns a scoring function.",
  ],
  [
    "Serve more users",
    "Reason about a running service with limited memory and many users.",
    "A long chat fills memory even when weights stay fixed. Which change directly shrinks the stored history?",
    "Cache quantization",
    "Increasing the training batch",
    0,
    "Keys and values accumulate as the conversation grows. Fewer bits per stored number reduce that cost.",
  ],
] as const;

const route = `Machine learning|What exactly gets learned?|Training selects a rule or adjusts numbers inside a rule. The resulting model can take a new input and produce a prediction without looking up a supplied answer.
Dataset|How is a dataset organized?|An example is one unit of observation. A field is one property of that unit. A dataset can contain tables, text, images or multiple types together.
Features|Does a feature have to be a number?|A raw feature can be a category, word or measurement. A neural network needs a numerical representation of it before doing calculations.
Labels|What separates a label from a feature?|The label is what the model should predict. Features are what it can use to predict it. The same column can play different roles for different tasks.
Data cleaning|Can cleaning distort the data?|Yes. An unusual measurement may be a valid rare case. Check how it was collected before treating it as an error.
#
Supervised learning|How does supervision work?|The training procedure predicts an answer, compares it with the supplied target and adjusts the rule to reduce future errors. The target is generally unavailable when the model is used.
Classification|What does a classifier actually return?|It can return a score for each category. A decision rule turns scores into a label, such as selecting the highest score or applying a threshold.
Regression|What makes a number a regression target?|Its numerical distance has meaning. Predicting 21 instead of 20 can be a smaller error than predicting 50. Categories numbered 20, 21 and 50 need not have that property.
Unsupervised learning|How can a method learn without answers?|It can optimize a property of the inputs themselves, such as how closely similar points can be grouped or how accurately a compact representation reconstructs the data.
Clustering|How does a cluster form?|In k-means, choose a number of groups and initial centers. Assign each point to its nearest center, move each center to the average of its assigned points and repeat until stable. The groups emerge from distances. Classification starts with known categories.
Self-supervision|Where does the learning signal come from?|Part of an example is withheld and becomes the target. The system can measure a prediction error because the hidden part was available before the example was transformed.
#
Generalization|How can you tell whether learning transfers?|Compare performance on familiar examples and independently collected examples. Good results on a similar population still leave uncertainty about very different settings.
Evaluation|What separates evaluation from training?|Training changes a model. Evaluation fixes the system being tested, measures its outputs and summarizes how well they satisfy a criterion.
Accuracy|What can accuracy hide?|Every example counts equally. A model can miss every member of a rare category and still score highly if the common category dominates.
Validation set|Why keep a separate validation set?|Comparing candidate models on their own training examples rewards memorization. A separate comparison set gives a better basis for choosing settings.
Test set|Why avoid repeatedly consulting test scores?|Each decision made using the score indirectly adapts the system to that sample. A new independent test is then needed for a clean final estimate.
Overfitting|What causes the gap between training and new data?|A flexible model can fit random quirks that occur only in the training sample. More representative data, constraints or stopping earlier can reduce the gap.
Benchmark|How is a benchmark different from a metric?|A metric defines a calculation, such as accuracy. A benchmark also specifies the tasks, data and conditions under which that calculation is used.
#
Vector|What does a dimension mean?|A dimension is one position in the list. A vector of 768 numbers has 768 coordinates. In learned representations, individual coordinates may have no simple name.
Weights|What does one weight do?|A weight multiplies one input signal before it is combined with others. A negative weight reverses the contribution’s sign. A zero weight removes that direct contribution.
Neural network|What is a layer?|A layer transforms one collection of numbers into another. Nonlinear operations between layers allow the network to learn relationships more complex than a single weighted sum.
Logits|Why use raw scores before probabilities?|A model can produce any real number without enforcing limits. A separate conversion step ensures the final probabilities lie between zero and one and sum to one.
Softmax|Why does the largest score get more probability?|Exponentiation makes a score advantage multiplicative. A two-point lead gives about 7.4 times the probability, regardless of the original scores.
Loss|How does loss differ from accuracy?|Accuracy asks whether the final choice is right. Loss can distinguish how certain the model was and often provides a smooth signal for adjusting weights.
Cross-entropy|Why penalize a confident mistake so heavily?|As the predicted probability of the correct outcome approaches zero, its negative logarithm grows without bound. The cost therefore reflects how surprising the observed answer was.
#
Gradient|How do you read a gradient entry?|A positive entry means that a small increase in that parameter tends to raise the measured quantity locally. Its magnitude gives the rate per unit change.
Backpropagation|How is this different from an optimizer?|Backpropagation calculates sensitivities by following operations in reverse. An optimizer decides how to use those sensitivities to change parameters.
Gradient descent|Why subtract the gradient?|The gradient points uphill locally. Taking a small step the other way is predicted to reduce the loss. A large step can go beyond where that approximation works.
Learning rate|Is the learning rate a model weight?|It is a setting of the training algorithm. It controls how updates are made and may change on a schedule. It is usually unnecessary for making predictions afterward.
Batch|What is batch size?|It counts examples grouped together. Larger training batches usually produce less noisy gradient estimates but require more working memory at a given sequence length.
Epoch|Is one epoch one update?|Only if the entire dataset is used for a single update. Ordinarily an epoch contains many batches and therefore many updates.
Regularization|How does regularization affect training?|It changes what the optimizer favors or what the network sees while learning. A slightly worse training fit can be worthwhile when performance improves on new examples.
Dropout|Are the dropped units permanently deleted?|No. A new random mask is sampled during training. Ordinary inference uses all units, unlike pruning which can remove connections permanently.
AdamW|What does the W stand for?|Weight decay. AdamW applies a separate shrinkage step to weights so the adaptive scaling of the gradient does not also rescale the decay.
#
Tokens|Is a token a word?|Sometimes. The boundaries depend on the tokenizer. Spaces, punctuation and parts of long words can each consume token positions.
Vocabulary|Why does vocabulary size matter?|A larger inventory can represent some phrases with fewer tokens. It also requires more entries in the embedding table and usually more possible scores at each output step.
Tokenization|Does tokenization understand meaning?|Its immediate job is to encode text as IDs using consistent rules. Representations that reflect meaning are learned through the model’s subsequent calculations.
Embeddings|How is an embedding different from an ID?|An ID identifies a row. The row contains learned numbers that a model can combine and compare. Nearby ID numbers alone say nothing about similarity.
Cosine similarity|What do the values mean?|One means the directions agree, zero means they are perpendicular and minus one means they are opposite. Whether that represents semantic similarity depends on the embedding model.
Semantic search|How are results retrieved?|A system commonly encodes documents ahead of time, then encodes the search query in a compatible space and looks up nearby document vectors.
#
Position encoding|How can a position be encoded?|One approach adds a position-specific pattern of numbers to the input. Another rotates query and key vectors so the score depends on relative position.
Query|Where does a query come from?|A learned matrix transforms the current token representation into a query. It is an internal array of numbers, even when the user has typed no question.
Key|Why keep a key separate from a value?|The information useful for deciding relevance can differ from the information worth retrieving. Separate transformations let the model learn the two roles independently.
Value|Does a higher attention score change the value?|It changes how much the value contributes to the weighted sum. The stored vector itself can be reused by another query with a different weight.
Attention|What is an attention head?|One head computes a set of matches and returns a weighted combination of values. Multiple heads run in parallel with separate learned transformations.
Causal mask|How does the mask block information?|For a prediction at a given position, scores for disallowed future keys are effectively set to negative infinity before normalization. Their resulting attention weights are zero.
Feed-forward layer|What makes it different from attention?|It transforms features inside one position at a time. Attention mixes information across positions. A transformer alternates these operations.
Residual connection|What is added to what?|A block receives a vector x, computes a change F(x) and returns x + F(x). If the change is zero, the original information passes through.
Transformer|Is a transformer the same as an LLM?|A transformer is an architecture, meaning a way of organizing calculations. A large language model is a trained system defined by its scale and language task. Transformers can also process images.
#
Next-token prediction|What exactly is predicted?|The output is a probability for each vocabulary entry given the earlier sequence. Choosing one entry from that distribution is a separate decoding decision.
Pretraining|What is left when pretraining ends?|A saved set of learned parameters, often called a checkpoint. The checkpoint can be used directly or adapted through additional training.
LLM|Where is the learned information stored?|Patterns are distributed across many learned parameters. A particular fact usually has no single identifiable storage location that can be read like a database row.
Context window|Is a larger window the same as better recall?|A larger window allows more input positions. It does not guarantee that the model will identify and correctly use every relevant detail within them.
Mixture of experts|What does expert mean here?|An expert is a trainable subnetwork. It may become useful for particular input patterns, but it need not correspond to a topic or human profession.
Router|How does routing choose an expert?|A learned transformation produces a score for each available block. A common rule activates the highest-scoring few and weights their contributions using those scores.
#
Inference|Can the output change while weights stay fixed?|Yes. The input, previous tokens and random sampling decisions can all change the next prediction without any training taking place.
Greedy decoding|Why might greedy decoding miss the best sentence?|It considers only the current step. A slightly less likely first choice can lead to a much more likely continuation overall.
Sampling|What role does randomness play?|The probabilities define how often each token should be chosen over many draws. A random draw picks a particular outcome, so two runs may differ.
Temperature|Does temperature change the ranking?|For positive temperatures the ranking stays the same. Dividing by the temperature changes the gaps between scores, so sampling becomes more or less concentrated.
Top-p sampling|How does top-p differ from top-k?|Top-k keeps a fixed number of candidates. Top-p keeps enough candidates to reach a probability total, so the number can change at every position.
Perplexity|What does a perplexity of 10 mean?|The observed tokens had a geometric mean predicted probability of one tenth. That is as surprising on average as choosing among ten equally likely options at each step.
Hallucination|How can a model sound certain and be wrong?|The training signal rewards predicting plausible text. A plausible sequence of words may express a claim for which there is no supporting evidence.
#
Fine-tuning|What changes during fine-tuning?|Training modifies parameters or adds trainable ones. Those changes persist in the saved model or adapter, unlike an instruction supplied for only one conversation.
Instruction tuning|How is it different from writing a prompt?|A prompt influences the current prediction through the input. Instruction tuning changes learned behavior by training on many examples of requests and desirable responses.
LoRA|What does low rank mean?|A large table of changes is expressed as two smaller tables multiplied together. Their narrow shared dimension limits how many independent directions of change can be represented.
Model size|Why do two models with the same parameter count occupy different space?|Each parameter can use a different number of bits. Storage also includes information for decoding compressed values and sometimes uncompressed parts.
Quantization|What gets lost during quantization?|Values that fall into the same level become indistinguishable. A scale maps stored codes back to approximate numbers, but cannot restore the original distinctions.
QLoRA|What stays frozen and what learns?|The compressed base weights remain fixed. Training adjusts the small adapter matrices. The precision used for arithmetic can be higher than the precision used for storage.
Pruning|Does pruning automatically speed up a model?|Only if the implementation saves work. A dense calculation may still multiply by zeros. Removing whole blocks or using sparse kernels can avoid those operations.
Distillation|Why can a smaller model imitate a larger one?|The teacher supplies informative targets on a chosen range of inputs. The student can approximate those behaviors without reproducing every ability or internal calculation of the teacher.
#
Preference data|What is one preference example?|It typically contains a prompt, a chosen answer and a rejected answer. The ordering says which response was preferred, without specifying an absolute quality score.
Reward model|What does a reward score mean?|Usually the ordering between two outputs for the same prompt matters most. A larger number need not correspond to a calibrated probability of correctness.
Reinforcement learning|What is a policy?|A policy is a rule that assigns actions or action probabilities to a situation. In language generation, the situation is the text so far and a possible action is choosing the next token.
RLHF|Where do humans enter the process?|People provide judgments, often by ranking alternative answers. A learned scoring model can generalize those judgments so people need not review every training response.
DPO|How can preferences train a model without a separate judge?|The training loss compares how strongly the model favors a chosen reply over a rejected one relative to a reference. Updating that difference directly uses the human comparison.
Verifier|What makes a verifier reliable?|It must measure the desired property. A program that passes a few tests might still fail on other inputs, so the scope of the checks matters.
GRPO|Why compare answers to the same prompt?|The group provides a local baseline for difficulty. An answer is reinforced according to its reward relative to other attempts at that problem.
#
GPU memory|What occupies memory besides weights?|Intermediate results, temporary workspaces and stored attention history take space during inference. Training often adds gradients and the optimizer’s running statistics.
KV cache|Why can earlier keys and values be reused?|In causal attention, earlier positions cannot see newly appended text. Their computed information stays valid while the model and earlier input remain unchanged.
Grouped-query attention|What is shared and what stays independent?|Several heads read the same keys and values. Each has a different query, so the heads can assign different weights to the same history.
Cache quantization|Does this change the model weights?|This compresses temporary attention data produced by a specific input. It can be used independently of how the permanent model parameters are stored.
FlashAttention|Is attention approximated to save time?|The algorithm reorganizes the same mathematical calculation into smaller blocks. Ordinary numerical rounding can differ, but it need not discard any allowed token pairs.
Latency|Which delay is being measured?|Time to first token includes waiting and prompt processing. Time between output tokens describes the reading pace. End-to-end latency runs through the final token.
Throughput|Does higher throughput mean faster replies?|A server can complete more total work by sharing calculations across requests while each individual request waits longer. Throughput and latency measure different outcomes.
Batching|What makes continuous batching different?|A static batch stays together until it finishes. A continuous scheduler can replace completed requests with waiting ones between token generation steps.
Speculative decoding|What happens when a draft token is rejected?|The target procedure supplies a corrected token and discards later guesses that relied on the rejected prefix. The algorithm resumes from the accepted text.`;
export const stages = route.split("\n#\n").map((block, c) => {
  const [title, goal, question, a, b, correct, reason] = chapters[c];
  return {
    title,
    goal,
    question,
    answers: [a, b],
    correct,
    reason,
    steps: block.split("\n").map((line) => {
      const [name, question, answer] = line.split("|");
      return { name, question, answer, c };
    }),
  };
});
export const steps = stages.flatMap((stage) => stage.steps);
if (
  steps.length !== index.size ||
  new Set(steps.map((s) => s.name)).size !== index.size ||
  steps.some((s) => !index.has(s.name))
)
  throw Error("Course must include every concept once");
export const explanations = new Map(steps.map((step) => [step.name, step]));
