import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { DatasetBundle, Subgroup } from "../src/schema";

function read(name: string) {
  return JSON.parse(readFileSync(new URL(`../demo/ml-llm/${name}.json`, import.meta.url), "utf8"));
}

const demo: DatasetBundle = {
  subject: read("subject"), concepts: read("concepts"), taxonomy: read("taxonomy"),
  relationships: read("relationships"), layout: read("layout"), learningPath: read("learning-path"),
};
const leaves = demo.concepts.concepts;

test("the demo explicitly distinguishes categories and methods from real examples", () => {
  function checkGroup(group: Subgroup) {
    assert.equal(group.meaning, "concept", group.id);
    group.subgroups?.forEach(checkGroup);
  }
  demo.subject.groups.forEach(checkGroup);
  const examples = new Set([
    "openai", "meta-ai", "deepmind", "anthropic", "ai2", "instructgpt-175b", "llama-2-chat",
    "gemini-pro", "olmo-7b", "bloom", "bigscience", "cai-study", "roots", "dolma", "c4",
    "humaneval", "mmlu", "gsm8k", "gguf",
  ]);
  for (const node of leaves) {
    assert.equal(node.meaning, examples.delete(node.id) ? "thing" : "concept", node.id);
  }
  assert.equal(examples.size, 0);
  assert.deepEqual(demo.learningPath!.chapters.flatMap(c => c.conceptIds).sort(), leaves.map(c => c.id).sort());
});
