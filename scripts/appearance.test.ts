import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PreferencesSchema } from "../src/schema/user-state";
import { choices, defaults } from "../src/schema/appearance";
import { MeaningIcon, NodeFace, contrast, highlightNode } from "../src/NodeFace";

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
  };
  assert.deepEqual(
    PreferencesSchema.parse(JSON.parse(JSON.stringify({ appearance })))
      .appearance,
    appearance,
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
