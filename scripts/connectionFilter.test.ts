import assert from "node:assert/strict";
import test from "node:test";
import { buildGraphModel, filterConnections, outsideFilter } from "../src/engine/graphModel";
import { findShortestPath } from "../src/engine/pathfinder";
import { ConceptsFileSchema, RelationshipsFileSchema, SubjectSchema } from "../src/schema";

const model = buildGraphModel({
  subject: SubjectSchema.parse({
    schemaVersion: 1, slug: "map", title: "Map", scope: "Test", learningGoals: ["Try"],
    groups: [{ id: "outer", name: "Outer", subgroups: [
      { id: "branch", name: "Branch", subgroups: [
        { id: "inner", name: "Inner", meaning: "thing" },
      ] },
    ] }],
  }),
  concepts: ConceptsFileSchema.parse({ concepts: ["leaf", "bud"].map(id => ({
    id, name: id, groupId: "outer", meaning: id === "leaf" ? "thing" : "concept",
    definition: "A detailed description of the concept.", parentTags: ["tag"],
    sources: [{ status: "unresolved", note: "Pending" }], qa: [{ prompt: "Why?", answer: "Because" }],
  })) }),
  relationships: RelationshipsFileSchema.parse({ relationships: [
    ["branch", "bud"], ["leaf", "inner"], ["inner", "branch"], ["bud", "leaf"],
  ].map(([from, to], i) => ({ id: "link-" + i, from, to, label: "links",
    explanation: "An example of a relationship." })) }),
  taxonomy: { categories: [{ id: "tag", parents: [] }] },
});

test("both endpoints must match, including nested groups and default concepts", () => {
  const [concept, thing] = model.relationships;
  const concepts = filterConnections(model, "concept");
  const things = filterConnections(model, "thing");
  assert.deepEqual(concepts.relationships, [concept]);
  assert.deepEqual(things.relationships, [thing]);
  assert.deepEqual(things.related("inner"), [thing]);
  assert.deepEqual(things.related("leaf"), [thing]);
  assert.deepEqual(concepts.related("inner"), []);
  assert.equal(things.entityById, model.entityById);
  assert.equal(filterConnections(model, "all"), model);
  assert.equal(model.relationships.length, 4);
});

test("path search cannot traverse a hidden mixed connection", () => {
  assert.equal(findShortestPath(model, "bud", "leaf", false).kind, "found");
  for (const meaning of ["thing", "concept"] as const) {
    assert.equal(findShortestPath(filterConnections(model, meaning), "bud", "leaf", false).kind, "disconnected");
  }
});

test("only nodes outside the chosen kind are grayed out", () => {
  assert.equal(outsideFilter("thing", "all"), false);
  assert.equal(outsideFilter("concept", "all"), false);
  assert.equal(outsideFilter("thing", "concept"), true);
  assert.equal(outsideFilter("concept", "concept"), false);
  assert.equal(outsideFilter("concept", "thing"), true);
  assert.equal(outsideFilter("thing", "thing"), false);
});
