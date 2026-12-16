import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { DatasetBundle } from "../src/schema";
import { renameGraph } from "../src/engine/renameGraph";
import { buildGraphModel } from "../src/engine/graphModel";

function read(name: string) {
  return JSON.parse(readFileSync(new URL(`../demo/ml-llm/${name}.json`, import.meta.url), "utf8"));
}

const graph: DatasetBundle = {
  subject: read("subject"), concepts: read("concepts"), taxonomy: read("taxonomy"),
  relationships: read("relationships"), learningPath: read("learning-path"), layout: read("layout"),
};

test("renaming changes only the displayed title and preserves the original bundle", () => {
  const original = structuredClone(graph);
  const renamed = renameGraph(graph, "  My graph  ");
  assert.deepEqual(graph, original);
  original.subject.title = "My graph";
  assert.deepEqual(renamed, original);
  assert.equal(buildGraphModel(renamed).subject.title, "My graph");
});

test("empty and whitespace-only graph titles are rejected", () => {
  for (const title of ["", "  \t "]) {
    assert.throws(() => renameGraph(graph, title), /title is required/);
  }
});
