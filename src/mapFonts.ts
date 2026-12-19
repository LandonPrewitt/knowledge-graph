import { useEffect, useState } from "react";
import type { MapFontId } from "./schema/appearance";

// Same stack as --font-sans in index.css: canvas measuring can't read CSS variables.
const system =
  '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", "Noto Sans", Arial, sans-serif';

/** The fonts offered for map text. The files behind the "Map ..." families are in mapFonts.css. */
export const mapFonts: Record<
  MapFontId,
  { label: string; kind: string; family: string }
> = {
  system: { label: "System", kind: "Default", family: system },
  inter: { label: "Inter", kind: "Sans", family: `"Map Inter", ${system}` },
  nunito: { label: "Nunito", kind: "Rounded", family: `"Map Nunito", ${system}` },
  atkinson: {
    label: "Atkinson Hyperlegible",
    kind: "Legible",
    family: `"Map Atkinson Hyperlegible Next", ${system}`,
  },
  "source-serif": {
    label: "Source Serif",
    kind: "Serif",
    family: '"Map Source Serif 4", Georgia, serif',
  },
  "roboto-slab": {
    label: "Roboto Slab",
    kind: "Slab",
    family: '"Map Roboto Slab", Georgia, serif',
  },
  "jetbrains-mono": {
    label: "JetBrains Mono",
    kind: "Mono",
    family: '"Map JetBrains Mono", Consolas, monospace',
  },
  "roboto-condensed": {
    label: "Roboto Condensed",
    kind: "Condensed",
    family: `"Map Roboto Condensed", ${system}`,
  },
  kalam: { label: "Kalam", kind: "Handwritten", family: `"Map Kalam", ${system}` },
};

const loaded = new Set<MapFontId>(["system"]);

/**
 * The chosen font once its file has loaded; until then, the font shown before it.
 * Text is therefore never measured with one font and drawn with another, and the
 * change of value is what makes labels measure themselves again.
 */
export function useMapFont(chosen: MapFontId): MapFontId {
  const [shown, setShown] = useState<MapFontId>(
    loaded.has(chosen) ? chosen : "system",
  );
  useEffect(() => {
    let stale = false;
    document.fonts.load(`700 20px ${mapFonts[chosen].family}`).then(
      () => {
        loaded.add(chosen);
        if (!stale) setShown(chosen);
      },
      (error) => console.warn(`Could not load the map font ${chosen}`, error),
    );
    return () => {
      stale = true;
    };
  }, [chosen]);
  return loaded.has(chosen) ? chosen : shown;
}

const canvas =
  typeof document === "undefined"
    ? null
    : document.createElement("canvas").getContext("2d");

/** Width of `text` at font size 1, or undefined where there is no canvas (tests). */
export function measureText(text: string, font: MapFontId, weight = 700) {
  if (!canvas) return undefined;
  canvas.font = `${weight} 20px ${mapFonts[font].family}`;
  return canvas.measureText(text).width / 20;
}

/**
 * Width at font size 1 of a group title or relationship label. The default font keeps
 * the average letter width its layout was tuned with; the others differ too much for that.
 */
export function estimateText(
  text: string,
  font: MapFontId,
  weight: number,
  averageLetter: number,
  letterSpacing = 0,
) {
  const measured = font === "system" ? undefined : measureText(text, font, weight);
  return measured === undefined
    ? text.length * averageLetter
    : measured + text.length * letterSpacing;
}
