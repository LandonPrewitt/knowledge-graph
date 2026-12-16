import assert from "node:assert/strict";
import test from "node:test";
import { buildGraphModel } from "../src/engine/graphModel";
import { parentTagLookup, parseParentTags } from "../src/engine/tagLookup";
import { ConceptsFileSchema, SubjectSchema } from "../src/schema";

function taxonomy(tag: string) {
  const model = buildGraphModel({
    subject: SubjectSchema.parse({
      schemaVersion: 1, slug: "map", title: "Map", scope: "Test", learningGoals: ["Try"],
      groups: [{ id: "group", name: "Group" }],
    }),
    concepts: ConceptsFileSchema.parse({ concepts: [{
      id: "node", name: "Node", groupId: "group", parentTags: ["node-topics", "group", tag],
      definition: "A detailed description of the concept.",
      sources: [{ status: "unresolved", note: "Pending" }],
    }] }),
    taxonomy: { categories: ["map", "group", "node-topics", tag].map(id => ({ id, parents: [] })) },
    relationships: { relationships: [] },
    layout: { mode: "manual", positions: {} },
  });
  return model.buildTaxonomy({ terms: {}, extraCategories: { custom: [] } });
}

test("only local tags and custom categories appear, without generated names", () => {
  assert.deepEqual(taxonomy("alpha").suggestionIds, ["alpha", "custom"]);
  assert.deepEqual(taxonomy("beta").suggestionIds, ["beta", "custom"]);
});

test("parent lookup skips entered tags and replaces only the current tag", () => {
  const tree = taxonomy("alpha");
  const lookup = parentTagLookup(tree, "node", "#custom, al, manual", 11);
  assert.deepEqual(lookup.options, ["alpha"]);
  assert.equal(lookup.replace("alpha"), "#custom, alpha, manual");
  assert.deepEqual(parentTagLookup(tree, "group", "#custom, ", 9).options, ["alpha"]);
  assert.deepEqual(parseParentTags("new-tag, #alpha custom"), ["new-tag", "alpha", "custom"]);
});
