import assert from "node:assert/strict";
import test from "node:test";
import { QuestionMatcher, findMatchingTextRanges, detectMatchingNodeIds } from "../src/engine/questions";

test("repeated question edits respect exclusions, longest phrases and Unicode boundaries", () => {
  const matcher = new QuestionMatcher([
    { id: "short", name: "model", aliases: ["MODEL"] },
    { id: "long", name: "language model", aliases: ["LLM", "C++"] },
  ]);
  const text = "Language MODEL, LLM, C++ and émodel";
  assert.deepEqual(detectMatchingNodeIds(text, matcher), ["long"]);
  assert.deepEqual(detectMatchingNodeIds(text, matcher, new Set(["long"])), ["short"]);
  assert.deepEqual(findMatchingTextRanges(text, matcher).map(m => m.text), ["Language MODEL", "LLM", "C++"]);
  assert.deepEqual(findMatchingTextRanges(" model model", matcher).map(m => m.start), [1, 7]);
});
