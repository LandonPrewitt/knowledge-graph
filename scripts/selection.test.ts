import assert from "node:assert/strict";
import test from "node:test";
import { doubleClickTarget, isUnconnectedPair, toggleConcept } from "../src/engine/selection";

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

test("isUnconnectedPair is true only for two distinct nodes without a direct edge", () => {
  const edges = [
    { from: "eval", to: "hallucination" },
    { from: "llm", to: "hallucination" },
  ];
  assert.equal(isUnconnectedPair("hallucination", "overfitting", edges), true);
  assert.equal(isUnconnectedPair("overfitting", "hallucination", edges), true);
  assert.equal(isUnconnectedPair("hallucination", "overfitting", []), true);

  // Existing direct connection in either direction keeps normal pair behavior.
  assert.equal(isUnconnectedPair("eval", "hallucination", edges), false);
  assert.equal(isUnconnectedPair("hallucination", "eval", edges), false);

  // Single selection, cleared pair, or identical endpoints do not hide edges.
  assert.equal(isUnconnectedPair("hallucination", "", edges), false);
  assert.equal(isUnconnectedPair("", "overfitting", edges), false);
  assert.equal(isUnconnectedPair("hallucination", "hallucination", edges), false);
});
