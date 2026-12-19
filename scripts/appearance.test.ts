import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PreferencesSchema } from "../src/schema/user-state";
import { choices, defaults } from "../src/schema/appearance";
import { borderStroke, Decoration, outline, MeaningIcon, NodeFace, contrast, highlightNode } from "../src/NodeFace";
import { AppearanceSettings, SettingsContent } from "../src/AppearanceSettings";

test("focus views suppress automatic neighbor outlines but keep path highlights", () => {
  assert.equal(highlightNode(true, true, false), false);
  assert.equal(highlightNode(true, true, true), true);
  assert.equal(highlightNode(false, true, false), true);
  assert.equal(highlightNode(false, false, false), false);
});

test("legacy preferences inherit paired icons and textures without overriding group colors", () => {
  const prefs = PreferencesSchema.parse({ theme: "dark", mapAutoFocus: false });
  assert.equal(prefs.theme, "dark");
  assert.equal(prefs.mapAutoFocus, false);
  assert.equal(prefs.appearance.concept.icon, "network");
  assert.equal(prefs.appearance.concept.texture, "contours");
  assert.equal(prefs.appearance.thing.icon, "cube");
  assert.equal(prefs.appearance.thing.texture, "grid");
  assert.equal(prefs.appearance.thing.color, undefined);
  assert.equal(prefs.appearance.showGrid, true);
});

test("independent appearance settings survive serialization", () => {
  const appearance = {
    concept: {
      icon: "none",
      texture: "dots",
      shape: "clipped",
      border: "double",
      fill: "solid",
      color: "#125175",
      tag: "tab",
    },
    thing: { ...defaults.thing, texture: "none" },
    showGrid: false,
  };
  assert.deepEqual(
    PreferencesSchema.parse(JSON.parse(JSON.stringify({ appearance })))
      .appearance,
    appearance,
  );
  // Existing saved appearance without showGrid defaults to showing the grid.
  const { showGrid: _, ...legacyAppearance } = appearance;
  assert.equal(
    PreferencesSchema.parse({ appearance: legacyAppearance }).appearance.showGrid,
    true,
  );
  assert.deepEqual(
    PreferencesSchema.parse({
      appearance: {
        ...appearance,
        concept: { ...appearance.concept, color: "invalid" },
      },
    }).appearance,
    defaults,
  );
});

test("every icon and texture combination keeps the label centered", () => {
  for (const icon of choices.icon)
    for (const texture of choices.texture) {
      const html = renderToStaticMarkup(
        createElement(NodeFace, {
          style: { ...defaults.concept, icon, texture },
          name: "RLHF",
          meaning: "concept",
          prefix: "demo",
          inherited: "#abcdef",
        }),
      );
      assert.match(
        html,
        /text-anchor="middle" dominant-baseline="central" y="0"/,
      );
      assert.equal(
        html.includes("url(#demo0" + texture + ")"),
        texture !== "none",
      );
      assert.equal(html.includes('fill="#abcdef"'), true);
      assert.equal(html.includes("M-14 7"), icon === "network");
    }
});
test("solid fills use contrasting ink", () => {
  assert.equal(contrast("#111138"), "#fff");
  assert.equal(contrast("#ffdd77"), "#000");
});

test("inspector icons label the concept network and thing cube", () => {
  const concept = renderToStaticMarkup(createElement(MeaningIcon, { meaning: "concept" }));
  const thing = renderToStaticMarkup(createElement(MeaningIcon, { meaning: "thing" }));
  assert.match(concept, /aria-label="Concept"/);
  assert.match(concept, /<circle/);
  assert.match(thing, /aria-label="Thing"/);
  assert.match(thing, /M0 -17L15 -8/);
});

test("groups use the same border modes as single nodes at every nesting radius", () => {
  for (const groupRadius of [64, 21, 16, 8]) {
    for (const border of choices.border) {
      const style = { ...defaults.thing, border, shape: "clipped" as const };
      const svg = renderToStaticMarkup(createElement(Decoration, {
        style, meaning: "thing", prefix: "map", ink: "black",
        x: -150, y: -100, width: 300, groupRadius,
      }));
      assert.equal(svg.includes(outline(290, 190, groupRadius - 5, style.shape)), border === "double");
      assert.deepEqual(borderStroke(border, "blue"), {
        stroke: border === "none" ? "transparent" : "blue",
        strokeDasharray: border === "dashed" ? "7 4" : undefined,
      });
    }
  }
  assert.equal(borderStroke("none", "blue", "mint").stroke, "mint");
});

test("settings trigger uses ghost styling for the map toolbar", () => {
  const html = renderToStaticMarkup(
    createElement(AppearanceSettings, { value: defaults, onSave: () => {} }),
  );
  assert.match(html, /aria-label="Settings"/);
  assert.match(html, /data-variant="ghost"/);
});

test("settings dialog organizes Nodes and Canvas sections with updated meaning labels and custom grid switch", () => {
  const noop = () => {};
  const nodesHtml = renderToStaticMarkup(
    createElement(SettingsContent, {
      draft: defaults,
      onChange: noop,
      onReset: noop,
      onCancel: noop,
      onSave: noop,
      initialSection: "nodes",
    }),
  );
  assert.match(nodesHtml, /role="tablist"/);
  assert.match(nodesHtml, />Nodes</);
  assert.match(nodesHtml, />Canvas</);
  assert.match(nodesHtml, />Ontology \(concept\)</);
  assert.match(nodesHtml, />Knowledge graph \(thing\)</);
  assert.match(nodesHtml, /aria-label="Ontology \(concept\) preview"/);
  assert.match(nodesHtml, /aria-label="Knowledge graph \(thing\) preview"/);
  assert.equal(nodesHtml.includes("<select"), false);

  const canvasOnHtml = renderToStaticMarkup(
    createElement(SettingsContent, {
      draft: defaults,
      onChange: noop,
      onReset: noop,
      onCancel: noop,
      onSave: noop,
      initialSection: "canvas",
    }),
  );
  assert.match(canvasOnHtml, /role="switch"/);
  assert.match(canvasOnHtml, /aria-checked="true"/);
  assert.match(canvasOnHtml, /Dots &amp; grid/);
  assert.equal(canvasOnHtml.includes('type="checkbox"'), false);

  const canvasOffHtml = renderToStaticMarkup(
    createElement(SettingsContent, {
      draft: { ...defaults, showGrid: false },
      onChange: noop,
      onReset: noop,
      onCancel: noop,
      onSave: noop,
      initialSection: "canvas",
    }),
  );
  assert.match(canvasOffHtml, /aria-checked="false"/);
  assert.match(canvasOffHtml, />Blank</);
});
