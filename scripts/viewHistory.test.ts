import assert from "node:assert/strict";
import test from "node:test";
import { viewHistory } from "../src/engine/viewHistory";

test("return to the initial view with its latest camera and revisit focus", () => {
  const h = viewHistory<number>();
  h.visit(1, "");
  h.visit(2, "");
  h.visit(3, "focus");
  assert.equal(h.travel("back", 3), 2);
  h.visit(2, "");
  assert.equal(h.travel("back", 2), undefined);
  assert.equal(h.travel("forward", 2), 3);
  h.visit(3, "focus");
  assert.deepEqual(h.back, [2]);
  assert.deepEqual(h.forward, []);
});

test("branching and dataset changes discard unavailable destinations", () => {
  const h = viewHistory<string>();
  for (const key of ["a", "b", "c"]) h.visit(key, key);
  h.travel("back", "c");
  h.visit("b", "b");
  h.visit("tag", "tag");
  assert.equal(h.travel("forward", "tag"), undefined);
  assert.equal(h.travel("back", "tag"), "b");
  h.reset();
  h.visit("new", "new");
  assert.deepEqual([h.back, h.forward], [[], []]);
});
