import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { connectionLayers } from "../src/connectionLayers";

test("all focus paths and arrow markers paint before the first label", () => {
  const connections = ["first", "second"].map((key) => ({
    line: createElement("path", { key, markerEnd: "url(#lit)" }),
    label: createElement("g", { key, "data-link": key },
      createElement("rect", { fill: "var(--plane)" })),
  }));
  const svg = renderToStaticMarkup(createElement("svg", null, connectionLayers(connections)));
  assert.deepEqual(svg.match(/marker-end|data-link/g), [
    "marker-end", "marker-end", "data-link", "data-link",
  ]);
});
