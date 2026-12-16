import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("only the definition drop cap is styled as uppercase", () => {
  const graph = readFileSync(new URL("../src/Graph.tsx", import.meta.url), "utf8");
  const paragraph = graph.match(/<p\s+([^>]+)>\s*\{selected\.definition\}\s*<\/p>/);
  assert.ok(paragraph, "Render the original definition unchanged");
  assert.match(paragraph[1], /["\s]first-letter:uppercase["\s]/);
  assert.doesNotMatch(paragraph[1], /["\s](uppercase|capitalize|lowercase)["\s]/);
});
