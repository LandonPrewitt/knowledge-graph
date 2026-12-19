import assert from "node:assert/strict";
import test from "node:test";
import { buildGraphModel } from "../src/engine/graphModel";
import { deleteConceptFromBundle } from "../src/engine/mutations";
import { convertNode } from "../src/engine/nodePreview";
import { pin, settleEdit } from "../src/engine/spatial";
import {
  ConceptsFileSchema,
  LayoutFileSchema,
  RelationshipsFileSchema,
  SubjectSchema,
  TaxonomyFileSchema,
  validateDataset,
  type DatasetBundle,
} from "../src/schema";

function nestedBundle(): DatasetBundle {
  return {
    subject: SubjectSchema.parse({
      schemaVersion: 1,
      slug: "map",
      title: "Map",
      scope: "Test",
      learningGoals: ["Verify group deletion"],
      defaultConceptId: "top-node",
      groups: [
        {
          id: "outer",
          name: "Outer",
          color: "#468abc",
          subgroups: [
            {
              id: "middle",
              name: "Middle",
              subgroups: [
                {
                  id: "inner",
                  name: "Inner",
                  subgroups: [{ id: "empty-deep", name: "Empty Deep" }],
                },
              ],
            },
          ],
        },
        { id: "sibling", name: "Sibling", color: "#65eac1" },
      ],
    }),
    concepts: ConceptsFileSchema.parse({
      concepts: [
        {
          id: "top-node",
          name: "Top node",
          groupId: "outer",
          definition: "Direct child of top-level group.",
          parentTags: ["tag"],
          sources: [{ status: "unresolved", note: "Pending" }],
        },
        {
          id: "mid-node",
          name: "Mid node",
          groupId: "outer",
          subgroupId: "middle",
          definition: "Direct child of middle subgroup.",
          parentTags: ["tag"],
          sources: [{ status: "unresolved", note: "Pending" }],
        },
        {
          id: "leaf",
          name: "Leaf",
          groupId: "outer",
          subgroupId: "inner",
          definition: "Child inside deeply nested subgroup.",
          parentTags: ["tag"],
          sources: [{ status: "unresolved", note: "Pending" }],
        },
        {
          id: "other",
          name: "Other",
          groupId: "sibling",
          definition: "Node in sibling group.",
          parentTags: ["tag"],
          sources: [{ status: "unresolved", note: "Pending" }],
        },
      ],
    }),
    taxonomy: { categories: [{ id: "tag", parents: [] }] },
    relationships: RelationshipsFileSchema.parse({
      relationships: [
        {
          from: "outer",
          to: "sibling",
          label: "links",
          explanation: "Relationship on top-level group.",
          direction: "one",
        },
        {
          from: "middle",
          to: "sibling",
          label: "links",
          explanation: "Relationship on middle subgroup.",
          direction: "one",
        },
        {
          from: "top-node",
          to: "mid-node",
          label: "connects",
          explanation: "Direct link between child concepts.",
          direction: "one",
        },
        {
          from: "mid-node",
          to: "leaf",
          label: "connects",
          explanation: "Link into deeper subgroup.",
          direction: "one",
        },
      ],
    }),
    layout: {
      mode: "manual",
      groups: { outer: { anchorConceptId: "top-node" } },
      positions: {
        "top-node": { x: -260, y: -140 },
        "mid-node": { x: -260, y: 120 },
        leaf: { x: 40, y: 120 },
        "empty-deep": { x: 40, y: 320 },
        other: { x: 700, y: 20 },
      },
    },
  };
}

function reload(bundle: DatasetBundle) {
  const saved = JSON.parse(JSON.stringify(bundle));
  saved.subject = SubjectSchema.parse(saved.subject);
  saved.concepts = ConceptsFileSchema.parse(saved.concepts);
  saved.relationships = RelationshipsFileSchema.parse(saved.relationships);
  saved.taxonomy = TaxonomyFileSchema.parse(saved.taxonomy);
  saved.layout = LayoutFileSchema.parse(saved.layout);
  assert.deepEqual(validateDataset(saved).errors, []);
  return buildGraphModel(saved);
}

test("deleting a top-level group preserves child nodes and promotes nested subgroups", () => {
  const start = nestedBundle();
  const before = reload(start);
  const next = convertNode(pin(start, before), before, "outer", true);
  const after = reload(next);

  assert.equal(after.entityById.has("outer"), false);
  assert.equal(after.conceptById.get("top-node")?.groupId, "");
  assert.deepEqual(after.conceptById.get("top-node")?.groupPathIds, []);
  assert.equal(after.containers.find((b) => b.id === "middle")?.depth, 0);
  assert.equal(after.containers.find((b) => b.id === "inner")?.depth, 1);
  assert.equal(after.containers.find((b) => b.id === "empty-deep")?.depth, 2);
  assert.deepEqual(after.conceptById.get("mid-node")?.groupPathIds, ["middle"]);
  assert.deepEqual(after.conceptById.get("leaf")?.groupPathIds, ["middle", "inner"]);
  assert.deepEqual(after.conceptById.get("other")?.groupPathIds, ["sibling"]);
  assert.equal(after.relationships.some((r) => r.from === "outer" || r.to === "outer"), false);
  assert.equal(after.relationships.some((r) => r.from === "middle" && r.to === "sibling"), true);
  assert.equal(after.relationships.some((r) => r.from === "top-node" && r.to === "mid-node"), true);
  assert.equal(after.relationships.some((r) => r.from === "mid-node" && r.to === "leaf"), true);
});

test("deleting nested subgroups lifts direct children and deeper subgroups into their parent", () => {
  const start = nestedBundle();
  const before = reload(start);
  const withoutMiddle = convertNode(pin(start, before), before, "middle", true);
  const afterMiddle = reload(withoutMiddle);

  assert.equal(afterMiddle.entityById.has("middle"), false);
  assert.equal(afterMiddle.containers.find((b) => b.id === "outer")?.depth, 0);
  assert.equal(afterMiddle.containers.find((b) => b.id === "inner")?.depth, 1);
  assert.equal(afterMiddle.containers.find((b) => b.id === "empty-deep")?.depth, 2);
  assert.deepEqual(afterMiddle.conceptById.get("top-node")?.groupPathIds, ["outer"]);
  assert.deepEqual(afterMiddle.conceptById.get("mid-node")?.groupPathIds, ["outer"]);
  assert.deepEqual(afterMiddle.conceptById.get("leaf")?.groupPathIds, ["outer", "inner"]);
  assert.equal(afterMiddle.relationships.some((r) => r.from === "middle" || r.to === "middle"), false);
  assert.equal(afterMiddle.relationships.some((r) => r.from === "mid-node" && r.to === "leaf"), true);

  const withoutInner = convertNode(pin(withoutMiddle, afterMiddle), afterMiddle, "inner", true);
  const afterInner = reload(withoutInner);

  assert.equal(afterInner.entityById.has("inner"), false);
  assert.equal(afterInner.containers.find((b) => b.id === "empty-deep")?.depth, 1);
  assert.deepEqual(afterInner.conceptById.get("leaf")?.groupPathIds, ["outer"]);
  assert.deepEqual(afterInner.conceptById.get("mid-node")?.groupPathIds, ["outer"]);
  assert.deepEqual(afterInner.conceptById.get("top-node")?.groupPathIds, ["outer"]);
});

test("deleting a concept removes only that node and its edges while keeping the bundle valid", () => {
  const start = nestedBundle();
  const before = reload(start);
  const next = settleEdit(deleteConceptFromBundle(pin(start, before), "top-node"), before, "top-node");
  const after = reload(next);

  assert.equal(after.entityById.has("top-node"), false);
  assert.equal(after.concepts.length, 3);
  assert.equal(after.relationships.some((r) => r.from === "top-node" || r.to === "top-node"), false);
  assert.equal(after.relationships.some((r) => r.from === "mid-node" && r.to === "leaf"), true);
});
