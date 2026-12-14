import { z } from "zod";
import { SlugSchema, SourceSchema } from "./primitives";

export const StudyQuestionSchema = z.object({
  prompt: z.string().min(1),
  answer: z.string().min(1),
});

/**
 * D03, D04, D06, D07: One canonical entry per concept, referenced by stable id
 * from relationships, taxonomy, learning paths, and learner state.
 */
export const ConceptSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
  groupId: SlugSchema,
  subgroupId: SlugSchema.optional(),
  definition: z.string().min(20),
  studyQuestion: StudyQuestionSchema.optional(),
  sources: z.array(SourceSchema).min(1),
  parentTags: z.array(SlugSchema).min(1),
});

export const ConceptsFileSchema = z.object({
  concepts: z.array(ConceptSchema).min(1),
});

export type StudyQuestion = z.infer<typeof StudyQuestionSchema>;
export type Concept = z.infer<typeof ConceptSchema>;
export type ConceptsFile = z.infer<typeof ConceptsFileSchema>;
