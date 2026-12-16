import { noMoves, recordMove, restoreMove } from "../src/engine/moves";
import assert from "node:assert/strict";
import test from "node:test";
import { buildGraphModel, buildGraphModelWithLayout } from "../src/engine/graphModel";
import { addConceptToBundle, addGroupToBundle, addNodeToBundle, conceptToGroup, deleteConceptFromBundle, dissolveGroup } from "../src/engine/mutations";
import { dropTarget, members, moveEntity, pin, placeNewNode } from "../src/engine/spatial";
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
  assert.ok(reload(nested).groups[0].height > after.groups[0].height);
  assert.equal(reload(moveEntity(nested, reload(nested), "leaf", "empty", { x: 0, y: 0 })).groups[0].height, after.groups[0].height);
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

function addLeaf(bundle: DatasetBundle, name: string, groupId: string, x: number, y: number) {
  const added = addConceptToBundle(bundle, {
    name, groupId, aliases: [], definition: "A concept used for arranging the map.",
    sources: fixture.concepts.concepts[0].sources, parentTags: ["tag"],
  });
  added.bundle.layout = { ...bundle.layout!, positions: {
    ...bundle.layout?.positions, [added.conceptId]: { x, y },
  } };
  return added.bundle;
}

function assertSeparate(model: ReturnType<typeof reload>, ...ids: string[]) {
  for (const id of ids) {
    for (const other of ids) {
      if (id === other) continue;
      const a = model.boundsById.get(id)!;
      const b = model.boundsById.get(other)!;
      assert.ok(Math.abs(a.center.x - b.center.x) > a.halfW + b.halfW ||
        Math.abs(a.center.y - b.center.y) > a.halfH + b.halfH, id + " overlaps " + other);
    }
  }
}

test("dropping onto a concept arranges a deep group and preserves manual moves", () => {
  const pair = addLeaf(fixture, "Second", "inner", 25, 112);
  const before = addLeaf(pair, "Incoming", "", 900, 20);
  const moved = moveEntity(before, reload(before), "incoming", "inner", { x: -888, y: 0 });
  const model = reload(moved);
  assertSeparate(model, "leaf", "second", "incoming");
  const [a, b, c] = model.concepts.map(node => model.points.get(node.id)!);
  assert.equal(a.y, b.y);
  assert.equal((a.x + b.x) / 2, c.x);
  assert.ok(c.y > a.y);
  assert.deepEqual(model.points.get("incoming"), moved.layout!.positions!.incoming);
  assert.deepEqual(model.boundsById.get("empty"), reload(before).boundsById.get("empty"));
  const manual = reload(moveEntity(moved, model, "leaf", "inner", { x: 4, y: 3 }));
  assert.deepEqual(manual.points.get("leaf"), { x: a.x + 4, y: a.y + 3 });
  assert.deepEqual(manual.points.get("second"), b);
  assert.deepEqual(manual.points.get("incoming"), c);
});

test("subgroups move as single items and nearby siblings stay fixed", () => {
  let before = addLeaf(fixture, "Partner", "inner", 12, 115);
  before = addLeaf(before, "Neighbor", "outer", 340, 20);
  before = addLeaf(before, "Direct", "middle", 12, 250);
  before = addLeaf(before, "Incoming", "", 900, 20);
  const model = reload(before);
  const moved = reload(moveEntity(before, model, "incoming", "middle", { x: -888, y: 230 }));
  assertSeparate(moved, "inner", "direct", "incoming");
  assertSeparate(moved, "middle", "neighbor");
  assert.deepEqual(moved.points.get("neighbor"), model.points.get("neighbor"));
  assert.equal(moved.points.get("partner")!.y - moved.points.get("leaf")!.y, 95);
  assert.equal(moved.points.get("partner")!.x, moved.points.get("leaf")!.x);
});

test("moving a group into a populated group keeps the subtree clear of concepts", () => {
  const before = addLeaf(fixture, "Resident", "empty", 700, 20);
  const moved = reload(moveEntity(before, reload(before), "middle", "empty", { x: 688, y: 0 }));
  assertSeparate(moved, "middle", "resident");
  assert.deepEqual(moved.conceptById.get("leaf")!.groupPathIds, ["empty", "middle", "inner"]);
});

test("a widening ancestor stays clear of nodes beside a stationary sibling", () => {
  let before = structuredClone(fixture);
  before.subject.groups[0].subgroups = [{ id: "inner", name: "Inner" }];
  before.layout!.positions!.leaf = { x: 0, y: 0 };
  before = addLeaf(before, "Sibling", "outer", -400, 0);
  before = addLeaf(before, "Outside", "", -400, 130);
  before = addLeaf(before, "Incoming", "", 500, 0);
  const model = reload(before);
  const after = reload(moveEntity(before, model, "incoming", "inner", { x: -500, y: 0 }));
  assertSeparate(after, "outer", "outside");
  assertSeparate(after, "sibling", "inner");
  assert.deepEqual(after.points.get("outside"), model.points.get("outside"));
  assert.deepEqual(after.points.get("sibling"), model.points.get("sibling"));
});

test("the node form creates an empty nested group and then a concept inside it", () => {
  const draft = {
    name: "Details", groupId: "inner", aliases: [], parentTags: [], sources: [], definition: "",
  };
  const model = reload(fixture);
  const group = addNodeToBundle(pin(fixture, model), draft, "group");
  const placed = placeNewNode(group.bundle, model, group.id, draft.groupId, { x: 12, y: 20 });
  const after = reload(placed);
  assert.equal(after.containers.find(b => b.id === group.id)?.depth, 3);
  assertSeparate(after, group.id, "leaf");
  assert.equal(after.concepts.length, 1);
  const child = addNodeToBundle(placed, {
    ...draft, name: "Example", groupId: group.id, definition: "An example inside the new group.",
    sources: fixture.concepts.concepts[0].sources,
  }, "concept");
  const saved = reload(placeNewNode(child.bundle, after, child.id, group.id, after.boundsById.get(group.id)!.center));
  assert.deepEqual(saved.conceptById.get(child.id)?.groupPathIds, ["outer", "middle", "inner", group.id]);
  assert.equal(fixture.subject.groups[0].subgroups![0].subgroups![0].subgroups, undefined);
});

test("creating a group retains shared fields and supports a new parent", () => {
  const draft = {
    name: "Archive", groupId: "", newGroupName: "Projects", aliases: ["Past"], parentTags: ["history"],
    definition: "Projects completed in previous years.", sources: fixture.concepts.concepts[0].sources,
    studyQuestion: { prompt: "Which years?", answer: "Previous years." },
  };
  const added = addNodeToBundle(fixture, draft, "group");
  const model = reload(added.bundle);
  const group = model.subject.groups.at(-1)!.subgroups![0];
  assert.equal(group.id, added.id);
  for (const key of ["definition", "aliases", "parentTags", "sources", "studyQuestion"] as const)
    assert.deepEqual(group[key], draft[key]);
});

test("undo and redo restore subtree order, anchors and rearranged neighbors across multiple moves", () => {
  const start = addLeaf(fixture, "Resident", "empty", 700, 20);
  const first = moveEntity(start, reload(start), "middle", "empty", { x: 688, y: 0 });
  const last = moveEntity(first, reload(first), "leaf", "", { x: 300, y: 200 });
  const history = recordMove(recordMove(noMoves, start), first);
  const one = restoreMove(history, "undo", last)!;
  const two = restoreMove(one.moves, "undo", one.bundle)!;
  assert.equal(restoreMove(two.moves, "undo", two.bundle), undefined);
  const three = restoreMove(two.moves, "redo", two.bundle)!;
  const four = restoreMove(three.moves, "redo", three.bundle)!;
  for (const [actual, expected] of [[one.bundle, first], [two.bundle, start], [three.bundle, first], [four.bundle, last]]) {
    assert.deepEqual(reload(actual).boundsById, reload(expected).boundsById);
    assert.deepEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
  }
  assert.equal(recordMove(one.moves, one.bundle).redo.length, 0);
  assert.equal(history.undo.length, 2);
  assert.equal(history.redo.length, 0);
});

test("undo restores automatic layout without overwriting edited content", async () => {
  const start = { ...fixture, layout: undefined };
  const model = await buildGraphModelWithLayout(start);
  const moved = moveEntity(start, model, "leaf", "", { x: 250, y: 20 });
  moved.subject.groups[0].name = "Renamed";
  moved.concepts.concepts[0].notes = [{ text: "Added later" }];
  const undo = restoreMove(recordMove(noMoves, start), "undo", moved)!;
  assert.equal(undo.bundle.layout, undefined);
  assert.deepEqual((await buildGraphModelWithLayout(undo.bundle)).boundsById, model.boundsById);
  assert.equal(undo.bundle.subject.groups[0].name, "Renamed");
  assert.deepEqual(undo.bundle.concepts.concepts[0].notes, [{ text: "Added later" }]);
  const redo = restoreMove(undo.moves, "redo", undo.bundle)!;
  assert.deepEqual(reload(redo.bundle).boundsById, reload(moved).boundsById);
});
