import { z } from "zod";
import { HexColorSchema } from "./primitives";

export const choices = {
  icon: ["none", "network", "cube", "ring", "square"],
  texture: ["none", "diagonal", "dots", "contours", "grid"],
  border: ["automatic", "solid", "dashed", "double", "none"],
  shape: ["rounded", "pill", "square", "clipped"],
  fill: ["wash", "solid", "none"],
  tag: ["none", "label", "tab"],
} as const;

export const mapFontIds = [
  "system",
  "inter",
  "nunito",
  "atkinson",
  "source-serif",
  "roboto-slab",
  "jetbrains-mono",
  "roboto-condensed",
  "kalam",
] as const;
export type MapFontId = (typeof mapFontIds)[number];

const style = z.object({
  icon: z.enum(choices.icon),
  texture: z.enum(choices.texture),
  border: z.enum(choices.border),
  shape: z.enum(choices.shape),
  fill: z.enum(choices.fill),
  tag: z.enum(choices.tag),
  color: HexColorSchema.optional(),
});
export type NodeStyle = z.infer<typeof style>;
export const AppearanceSchema = z.object({
  concept: style,
  thing: style,
  showGrid: z.boolean().default(true),
  // An unknown font must not reset the rest of the appearance settings.
  font: z.enum(mapFontIds).default("system").catch("system"),
});
export type Appearance = z.infer<typeof AppearanceSchema>;
const base = {
  border: "automatic",
  shape: "rounded",
  fill: "wash",
  tag: "none",
} as const;
export const defaults: Appearance = {
  concept: { ...base, icon: "network", texture: "contours" },
  thing: { ...base, icon: "cube", texture: "grid" },
  showGrid: true,
  font: "system",
};
