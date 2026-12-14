import { z } from "zod";
import { SlugSchema } from "./primitives";

export const ChapterCheckSchema = z.object({
  question: z.string().min(1),
  answers: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().nonnegative(),
  reason: z.string().min(1),
});

export const ChapterSchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  goal: z.string().min(1),
  conceptIds: z.array(SlugSchema).min(1),
  check: ChapterCheckSchema.optional(),
});

/**
 * D07: Optional beginner path sequencing concepts by prerequisites.
 * Concept explanations live on the concept itself; the path supplies order,
 * chapter goals, and optional recall checks.
 */
export const LearningPathFileSchema = z.object({
  title: z.string().min(1).default("Beginner path"),
  completionPrompt: z.string().min(1).optional(),
  chapters: z.array(ChapterSchema).min(1),
});

export type ChapterCheck = z.infer<typeof ChapterCheckSchema>;
export type Chapter = z.infer<typeof ChapterSchema>;
export type LearningPathFile = z.infer<typeof LearningPathFileSchema>;
