import { z } from "zod";
import { SlugSchema } from "./primitives";

export const QuestionSchema = z.object({
  id: SlugSchema,
  prompt: z.string().min(1),
  answer: z.string().optional(),
  createdAt: z.string(),
  answeredAt: z.string().optional(),
  nodeIds: z.array(SlugSchema).default([]),
  unlinkedNodeIds: z.array(SlugSchema).default([]),
  relationshipIds: z.array(z.string().min(1)).default([]),
});

export const QuestionsFileSchema = z.object({
  questions: z.array(QuestionSchema).default([]),
});

export type Question = z.infer<typeof QuestionSchema>;
export type QuestionsFile = z.infer<typeof QuestionsFileSchema>;

export function isQuestionAnswered(question: Pick<Question, "answer">): boolean {
  return Boolean(question.answer?.trim());
}
