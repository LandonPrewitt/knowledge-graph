import assert from "node:assert/strict";
import test from "node:test";
import { toggleConcept } from "../src/engine/selection";

test("Shift selects in order and ignores a third concept", () => {
  const single = toggleConcept("", "", "a");
  assert.deepEqual(single, ["a", ""]);
  const pair = toggleConcept(...single, "b");
  assert.deepEqual(pair, ["a", "b"]);
  assert.deepEqual(toggleConcept(...pair, "c"), pair);
});

test("Shift toggles either endpoint and never duplicates a concept", () => {
  assert.deepEqual(toggleConcept("a", "b", "a"), ["b", ""]);
  assert.deepEqual(toggleConcept("a", "b", "b"), ["a", ""]);
  assert.deepEqual(toggleConcept("a", "", "a"), ["", ""]);
});
