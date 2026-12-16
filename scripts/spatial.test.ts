import assert from "node:assert/strict";
import test from "node:test";
import { buildGraphModel, buildGraphModelWithLayout } from "../src/engine/graphModel";
import { addConceptToBundle, addGroupToBundle, conceptToGroup, deleteConceptFromBundle, dissolveGroup } from "../src/engine/mutations";
import { dropTarget, members, moveEntity, pin } from "../src/engine/spatial";
import { ConceptsFileSchema, LayoutFileSchema, SubjectSchema, validateDataset, type DatasetBundle } from "../src/schema";

const fixture: DatasetBundle = {
  subject: SubjectSchema.parse({
    schemaVersion: 1, slug: "map", title: "Map", scope: "Test", learningGoals: ["Try"],
    defaultConceptId: "leaf",
    groups: [
      { id: "outer", name: "Outer", color: "#468abc", subgroups: [
        { id: "middle", name: "Middle", subgroups: [{ id: "inner", name: "Inner" }] },
      ] },
      { id: "empty", name: "Empty" },
    ],
  }),
  concepts: ConceptsFileSchema.parse({ concepts: [{
    id: "leaf", name: "Leaf", groupId: "outer", subgroupId: "inner",
    definition: "This is the leaf concept.", parentTags: ["tag"],
    sources: [{ status: "unresolved", note: "Pending" }], notes: [{ text: "Keep" }],
  }] }),
  taxonomy: { categories: [{ id: "tag", parents: [] }] },
  relationships: { relationships: [{ from: "leaf", to: "outer", label: "belongs to",
    explanation: "An example of a relationship.", direction: "one" }] },
  learningPath: { title: "Test", chapters: [{ title: "One", goal: "Test", id: "one", conceptIds: ["leaf"] }] },
  layout: { mode: "manual", groups: { outer: { anchorConceptId: "leaf" } },
    positions: { leaf: { x: 12, y: 20 }, empty: { x: 700, y: 20 } } },
};

function reload(bundle: DatasetBundle) {
  const saved = JSON.parse(JSON.stringify(bundle));
  saved.subject = SubjectSchema.parse(saved.subject);
  saved.concepts = ConceptsFileSchema.parse(saved.concepts);
  saved.layout = LayoutFileSchema.parse(saved.layout);
  assert.deepEqual(validateDataset(saved).errors, []);
  return buildGraphModel(saved);
}

test("move a subtree across roots, reject cycles, and detach to canvas", () => {
  const model = reload(fixture);
  assert.equal(dropTarget(model, members(model, "empty"), { x: 12, y: 20 }), "inner");
  const delta = { x: 690, y: 0 };
  assert.equal(moveEntity(fixture, model, "outer", "inner", delta), fixture);
  const moved = moveEntity(fixture, model, "middle", "empty", delta);
  const after = reload(moved);
  assert.deepEqual(after.concepts[0].groupPathIds, ["empty", "middle", "inner"]);
  assert.deepEqual(after.points.get("leaf"), { x: 702, y: 20 });
  assert.equal(moved.layout?.groups?.outer.anchorConceptId, undefined);
  const detached = moveEntity(moved, after, "middle", "", delta);
  assert.deepEqual(reload(detached).concepts[0].groupPathIds, ["middle", "inner"]);
  assert.deepEqual(fixture.layout?.positions?.leaf, { x: 12, y: 20 });
});

test("move individual concepts, retain empty containers, and resize ancestors", () => {
  const model = reload(fixture);
  const moved = moveEntity(fixture, model, "leaf", "", { x: 800, y: 400 });
  const after = reload(moved);
  assert.deepEqual(after.concepts[0].groupPathIds, []);
  assert.equal(after.containers.length, 4);
  const nested = moveEntity(moved, after, "leaf", "middle", { x: 0, y: 0 });
  assert.ok(reload(nested).groups[0].width > after.groups[0].width);
  assert.equal(reload(moveEntity(nested, reload(nested), "leaf", "empty", { x: 0, y: 0 })).groups[0].width, after.groups[0].width);
});

test("conversion preserves content, links and learning order, deletion lifts children", () => {
  const group = conceptToGroup(fixture, "leaf");
  assert.equal(reload(group).learningPath, null);
  const back = dissolveGroup(group, "leaf", true);
  assert.deepEqual(reload(back).concepts[0].notes, [{ text: "Keep" }]);
  assert.equal(reload(back).learningPath?.steps[0].conceptId, "leaf");
  assert.deepEqual(back.relationships, fixture.relationships);
  const lifted = dissolveGroup(back, "outer", false);
  assert.deepEqual(reload(lifted).concepts[0].groupPathIds, ["middle", "inner"]);
  assert.equal(lifted.relationships.relationships.length, 0);
  assert.equal(reload(deleteConceptFromBundle(lifted, "leaf")).concepts.length, 0);
});

test("automatic layout retains empty groups and can be pinned", async () => {
  const empty = deleteConceptFromBundle(fixture, "leaf");
  empty.layout = undefined;
  const model = await buildGraphModelWithLayout(empty);
  assert.equal(model.containers.length, 4);
  const next = pin(empty, model);
  const created = addGroupToBundle(next, "Inner");
  assert.notEqual(created.groupId, "inner");
  const { bundle } = addConceptToBundle(created.bundle, {
    name: "Middle", groupId: "inner", aliases: [], definition: "This is a test definition.",
    sources: [{ status: "unresolved", note: "Test" }], parentTags: [],
  });
  assert.deepEqual(reload(bundle).concepts[0].groupPathIds, ["outer", "middle", "inner"]);
});

test("deleting an entity retains shared categories and avoids fallback cycles", () => {
  const shared = structuredClone(fixture);
  shared.taxonomy.categories.push({ id: "outer", parents: [] });
  shared.concepts.concepts[0].parentTags = ["outer"];
  assert.deepEqual(reload(dissolveGroup(shared, "outer", false)).concepts[0].parentTags, ["outer"]);

  const cycle = structuredClone(fixture);
  cycle.subject.groups[0].parentTags = ["leaf"];
  const added = addConceptToBundle(cycle, {
    name: "Other", aliases: [], parentTags: ["tag"], groupId: "outer",
    definition: "Another example definition.", sources: fixture.concepts.concepts[0].sources,
  });
  added.bundle.concepts.concepts[0].parentTags = ["other"];
  reload(added.bundle);
  reload(deleteConceptFromBundle(added.bundle, "other"));
});
