/**
 * The interactive visuals a node can list in its `visuals` field (concepts.json or
 * subject.json). Ids are saved in people's maps, so never rename or reuse one.
 *
 * This file stays free of React so the validator can read it. registry.tsx holds the
 * component for each id; TypeScript reports an id that is missing there.
 */
export const visualNames = {
  "next-word-prediction": "Next-word prediction",
  pretraining: "Pretraining",
  "mixture-of-experts": "Mixture of experts",
  "fine-tuning": "Fine-tuning",
  "learning-from-rewards": "Learning from rewards",
  distillation: "Distillation",
  quantization: "Quantization",
  "kv-cache": "KV cache",
} as const;

export type VisualId = keyof typeof visualNames;

export const visualIds = Object.keys(visualNames) as VisualId[];

export function isVisualId(id: string): id is VisualId {
  return Object.hasOwn(visualNames, id);
}

/** Display name; an id this app doesn't know shows as itself. */
export function visualName(id: string): string {
  return isVisualId(id) ? visualNames[id] : id;
}
