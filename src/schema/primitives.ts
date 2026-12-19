import { z } from "zod";

export const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be lowercase kebab-case (a-z, 0-9, hyphens)");

export const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a 6-digit hex color like #54c8ed");

export const SafeFilenameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(
    /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/,
    "Filename must be a safe basename without path separators",
  )
  .refine((s) => !s.includes(".."), "Filename must not contain '..'");

export const AttachmentSchema = z.object({
  id: SlugSchema,
  filename: SafeFilenameSchema,
  mimeType: z.string().min(1),
  name: z.string().min(1).optional(),
  createdAt: z.string().optional(),
});

/**
 * Interactive visuals shown on a node, by id from src/visuals/catalog.ts. Unknown ids
 * still load (the validator warns), so a map made for a newer app opens here.
 */
export const VisualsSchema = z.array(SlugSchema).transform((ids) => [...new Set(ids)]);

/**
 * Links / sources attached to a node, group, or relationship.
 * Supports simple URL links (`{ url, label? }`) alongside legacy verified/unresolved
 * entries so existing datasets remain 100% backwards-compatible.
 */
export const VerifiedSourceSchema = z.object({
  status: z.literal("verified"),
  title: z.string().min(1).optional(),
  publisher: z.string().min(1).optional(),
  kind: z
    .enum([
      "glossary",
      "documentation",
      "paper",
      "standard",
      "textbook",
      "institution",
      "reference",
    ])
    .optional(),
  url: z.url(),
});

export const UnresolvedSourceSchema = z.object({
  status: z.literal("unresolved"),
  note: z.string().min(1),
});

export const LinkSchema = z.object({
  url: z.url(),
  label: z.string().min(1).optional(),
});

export const SourceSchema = z.union([
  VerifiedSourceSchema,
  UnresolvedSourceSchema,
  LinkSchema,
]);

export type Slug = z.infer<typeof SlugSchema>;
export type Attachment = z.infer<typeof AttachmentSchema>;
export type VerifiedSource = z.infer<typeof VerifiedSourceSchema>;
export type UnresolvedSource = z.infer<typeof UnresolvedSourceSchema>;
export type Link = z.infer<typeof LinkSchema>;
export type Source = z.infer<typeof SourceSchema>;

export function getSourceUrl(source: Source): string | null {
  return "url" in source ? source.url : null;
}

export function isUnresolvedSource(source: Source): source is UnresolvedSource {
  return "status" in source && source.status === "unresolved";
}

export function toSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
