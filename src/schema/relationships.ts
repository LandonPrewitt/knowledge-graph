import { z } from "zod";
import { AttachmentSchema, SlugSchema, SourceSchema } from "./primitives";

export const DirectionSchema = z.enum(["one", "both", "none"]);

/**
 * D05: Direction expresses the stated relationship ("one" = source -> target,
 * "both" = reciprocal influence, "none" = undirected association).
 */
export const RelationshipSchema = z.object({
  id: SlugSchema.optional(),
  from: SlugSchema,
  to: SlugSchema,
  direction: DirectionSchema.default("one"),
  label: z.string().min(1).max(48),
  explanation: z.string().default(""),
  sources: z.array(SourceSchema).default([]),
  attachments: z.array(AttachmentSchema).default([]),
});

export const RelationshipsFileSchema = z.object({
  relationships: z.array(RelationshipSchema),
});

export type Direction = z.infer<typeof DirectionSchema>;
export type Relationship = z.infer<typeof RelationshipSchema>;
export type RelationshipsFile = z.infer<typeof RelationshipsFileSchema>;
