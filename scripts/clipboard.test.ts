import assert from "node:assert/strict";
import test from "node:test";
import { copyNode, pasteNode } from "../src/engine/clipboard";
import { buildGraphModel } from "../src/engine/graphModel";
import {
  ConceptsFileSchema, LayoutFileSchema, RelationshipsFileSchema, SubjectSchema,
  TaxonomyFileSchema, validateDataset, type DatasetBundle,
} from "../src/schema";

function graph(): DatasetBundle {
  const subject = SubjectSchema.parse({
    schemaVersion: 1, slug: "map", title: "Map", scope: "Test", learningGoals: ["Try"],
    groups: [{ id: "outer", name: "Outer", subgroups: [
      { id: "branch", name: "Branch", parentTags: ["leaf"], notes: [{ text: "Keep" }],
        subgroups: [{ id: "inner", name: "Inner" }, { id: "empty", name: "Empty" }] },
    ] }],
  });
  const concepts = ConceptsFileSchema.parse({ concepts: ["leaf", "bud"].map(id => ({
    id, name: id, groupId: "outer", subgroupId: id === "leaf" ? "inner" : "branch",
    definition: "A detailed description of the concept.", parentTags: [id === "leaf" ? "tag" : "leaf"],
    sources: [{ status: "unresolved", note: "Pending" }], qa: [{ prompt: "Why?", answer: "Because" }],
  })) });
  const relationships = RelationshipsFileSchema.parse({ relationships: [
    ["inner", "branch"], ["leaf", "bud"], ["branch", "outer"], ["outer", "leaf"],
  ].map(([from, to], i) => ({ id: "link-" + i, from, to, label: "links",
    explanation: "An example of a relationship." })) });
  return { subject, concepts, relationships,
    taxonomy: { categories: [{ id: "tag", label: "Tag", parents: ["topic"] }, { id: "topic", parents: [] }] },
    layout: { mode: "manual", positions: {
      leaf: { x: 0, y: 0 }, bud: { x: 500, y: 20 }, empty: { x: -500, y: 20 },
    } },
  };
}

function check(bundle: DatasetBundle) {
  SubjectSchema.parse(bundle.subject);
  ConceptsFileSchema.parse(bundle.concepts);
  RelationshipsFileSchema.parse(bundle.relationships);
  TaxonomyFileSchema.parse(bundle.taxonomy);
  LayoutFileSchema.parse(bundle.layout);
  assert.deepEqual(validateDataset(bundle).errors, []);
  return buildGraphModel(bundle);
}

const point = { x: 2000, y: 400 };

test("nested copy is independent and keeps only internal edges and descendants", () => {
  const source = graph();
  const model = buildGraphModel(source);
  const clip = copyNode(source, model, "branch");
  source.concepts.concepts[0].qa.length = 0;
  const dest = graph();
  dest.subject.groups = [{ id: "other", name: "Other" }];
  dest.concepts.concepts = [];
  dest.relationships.relationships = [];
  dest.taxonomy.categories = [];
  const result = pasteNode(dest, buildGraphModel(dest), clip, point);
  const after = check(result.bundle);
  assert.deepEqual(result.center, point);
  assert.equal(after.entityById.has("outer"), false);
  assert.equal(after.entityById.get("branch")!.color, model.entityById.get("outer")!.color);
  assert.equal(after.entityById.get("branch")!.notes[0].text, "Keep");
  assert.equal(after.entityById.get("empty")!.depth, 1);
  assert.deepEqual(after.conceptById.get("leaf")!.groupPathIds, ["branch", "inner"]);
  assert.deepEqual(after.conceptById.get("bud")!.groupPathIds, ["branch"]);
  assert.equal(after.conceptById.get("leaf")!.qa.length, 1);
  assert.deepEqual(after.relationships, model.relationships.slice(0, 2));
  assert.equal(after.points.get("bud")!.x - after.points.get("leaf")!.x, 500);
  assert.equal(result.bundle.taxonomy.categories.length, 2);
  assert.equal(dest.subject.groups.length, 1);
});

test("repeated group pastes avoid occupied space and remap tags, names and links", () => {
  let bundle = graph();
  const clip = copyNode(bundle, check(bundle), "outer");
  for (const n of [2, 3]) {
    const before = check(bundle);
    const origin = before.boundsById.get("outer")!.center;
    const result = pasteNode(bundle, before, clip, origin);
    bundle = result.bundle;
    const after = check(bundle);
    assert.notDeepEqual(result.center, origin);
    for (const [key, bounds] of before.boundsById) assert.deepEqual(after.boundsById.get(key), bounds);
    assert.equal(after.conceptById.get("bud-" + n)!.parentTags[0], "leaf-" + n);
    assert.equal(after.relationships.at(-1)!.to, "leaf-" + n);
    assert.equal(new Set(after.relationships.map(r => r.id)).size, after.relationships.length);
    assert.equal(bundle.taxonomy.categories.length, 2);
  }
});

test("a concept detaches and an outside term becomes an independent tag", () => {
  const source = graph();
  const model = check(source);
  const result = pasteNode(source, model, copyNode(source, model, "bud"), model.points.get("bud")!);
  const after = check(result.bundle);
  const copy = after.conceptById.get(result.id)!;
  assert.deepEqual(copy.groupPathIds, []);
  assert.deepEqual(after.related(copy.id), []);
  assert.notEqual(copy.parentTags[0], "leaf");
  assert.deepEqual(after.points.get("bud"), model.points.get("bud"));
  assert.deepEqual(after.points.get(copy.id), result.center);
});
