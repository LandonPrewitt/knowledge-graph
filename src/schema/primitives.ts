import { z } from "zod";

export const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be lowercase kebab-case (a-z, 0-9, hyphens)");

export const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a 6-digit hex color like #54c8ed");

/**
 * D04: Every concept links to an authoritative online resource, or explicitly
 * flags an unresolved source rather than presenting an unofficial page as official.
 */
export const VerifiedSourceSchema = z.object({
  status: z.literal("verified"),
  title: z.string().min(1),
  publisher: z.string().min(1),
  kind: z.enum([
    "glossary",
    "documentation",
    "paper",
    "standard",
    "textbook",
    "institution",
    "reference",
  ]),
  url: z.url(),
});

export const UnresolvedSourceSchema = z.object({
  status: z.literal("unresolved"),
  note: z.string().min(1),
});

export const SourceSchema = z.discriminatedUnion("status", [
  VerifiedSourceSchema,
  UnresolvedSourceSchema,
]);

export type Slug = z.infer<typeof SlugSchema>;
export type VerifiedSource = z.infer<typeof VerifiedSourceSchema>;
export type UnresolvedSource = z.infer<typeof UnresolvedSourceSchema>;
export type Source = z.infer<typeof SourceSchema>;

export function toSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
