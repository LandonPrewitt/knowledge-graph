import { z } from "zod";
import { SlugSchema } from "./primitives";

export const PointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const GroupLayoutHintSchema = z.object({
  grid: z.tuple([z.number().finite(), z.number().finite()]).optional(),
  anchorConceptId: SlugSchema.optional(),
});

/**
 * Optional layout hints. When omitted or mode === "auto", the engine computes
 * a grouped layout automatically.
 */
export const LayoutFileSchema = z.object({
  mode: z.enum(["auto", "radial-groups", "manual"]).default("auto"),
  groups: z.record(SlugSchema, GroupLayoutHintSchema).optional(),
  positions: z.record(SlugSchema, PointSchema).optional(),
});

export type Point = z.infer<typeof PointSchema>;
export type GroupLayoutHint = z.infer<typeof GroupLayoutHintSchema>;
export type LayoutFile = z.infer<typeof LayoutFileSchema>;
