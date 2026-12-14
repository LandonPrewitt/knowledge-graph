import { z } from "zod";
import { SlugSchema } from "./primitives";

/**
 * D06 & D13: Broader category hierarchy (multi-parent DAG).
 * Category IDs share the kebab-case namespace with concept IDs so a concept
 * can seamlessly double as a broader category without ambiguity.
 */
export const CategorySchema = z.object({
  id: SlugSchema,
  label: z.string().min(1).optional(),
  parents: z.array(SlugSchema).default([]),
});

export const TaxonomyFileSchema = z.object({
  categories: z.array(CategorySchema),
});

export type Category = z.infer<typeof CategorySchema>;
export type TaxonomyFile = z.infer<typeof TaxonomyFileSchema>;
