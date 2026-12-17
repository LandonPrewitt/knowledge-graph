import assert from "node:assert/strict";
import test from "node:test";
import { doubleClickTarget, toggleConcept } from "../src/engine/selection";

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

test("double-click focuses the same node with auto-focus off", () => {
  assert.equal(doubleClickTarget("a", "a", 2, true, false), "a");
  assert.equal(doubleClickTarget("a", "b", 2, true, false), "");
});

test("auto-focus can move the first node away before the second release", () => {
  assert.equal(doubleClickTarget("group", "", 2, true, true), "group");
  assert.equal(doubleClickTarget("a", "b", 2, true, true), "a");
});

test("single clicks, drags, background, Shift and path picks cannot start focus", () => {
  assert.equal(doubleClickTarget("a", "a", 1, true, true), "");
  assert.equal(doubleClickTarget("", "a", 2, true, true), "");
  assert.equal(doubleClickTarget("", "", 2, true, false), "");
  assert.equal(doubleClickTarget("a", "a", 2, false, true), "");
});
