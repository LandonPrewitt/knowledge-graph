import assert from "node:assert/strict";
import test from "node:test";
import { buildGraphModel, type GroupContainer } from "../src/engine/graphModel.ts";
import { members, moveEntity } from "../src/engine/spatial.ts";
import { SNAP_SCREEN_PX, snapGroupDrag } from "../src/engine/snap.ts";
import {
  ConceptsFileSchema,
  LayoutFileSchema,
  SubjectSchema,
  validateDataset,
  type DatasetBundle,
} from "../src/schema/index.ts";

function concept(id: string, groupId: string, subgroupId?: string) {
  return {
    id,
    name: id.toUpperCase(),
    groupId,
    subgroupId,
    definition: `Definition for ${id}.`,
    parentTags: [],
    sources: [{ status: "unresolved" as const, note: "test" }],
  };
}

function makeFixture(): DatasetBundle {
  return {
    subject: SubjectSchema.parse({
      schemaVersion: 1,
      slug: "snap-test",
      title: "Snap Test",
      scope: "Unit tests for group alignment snapping",
      learningGoals: ["Verify magnetic alignment snapping across nesting levels"],
      defaultConceptId: "c-near",
      groups: [
        { id: "top-far", name: "Top Far" },
        { id: "top-near", name: "Top Near" },
        { id: "top-side", name: "Top Side" },
        { id: "top-mover", name: "Top Mover" },
        {
          id: "parent-a",
          name: "Parent A",
          subgroups: [
            {
              id: "a1",
              name: "A1",
              subgroups: [
                { id: "a1x", name: "A1X" },
                { id: "a1y", name: "A1Y" },
              ],
            },
            { id: "a2", name: "A2" },
          ],
        },
        {
          id: "parent-b",
          name: "Parent B",
          subgroups: [{ id: "b1", name: "B1" }],
        },
      ],
    }),
    concepts: ConceptsFileSchema.parse({
      concepts: [
        concept("c-far", "top-far"),
        concept("c-near", "top-near"),
        concept("c-side", "top-side"),
        concept("c-mover", "top-mover"),
        concept("c-a1x", "parent-a", "a1x"),
        concept("c-a1y", "parent-a", "a1y"),
        concept("c-a2", "parent-a", "a2"),
        concept("c-b1", "parent-b", "b1"),
      ],
    }),
    taxonomy: { categories: [] },
    relationships: { relationships: [] },
    learningPath: {
      title: "Test",
      chapters: [
        {
          id: "all",
          title: "All",
          goal: "Cover fixture concepts",
          conceptIds: ["c-far", "c-near", "c-side", "c-mover", "c-a1x", "c-a1y", "c-a2", "c-b1"],
        },
      ],
    },
    layout: LayoutFileSchema.parse({
      mode: "manual",
      positions: {
        // Top-level groups: top-far and top-near share the exact same x (left/right edges)
        "c-far": { x: 0, y: -600 },
        "c-near": { x: 0, y: 0 },
        "c-side": { x: 600, y: 300 },
        "c-mover": { x: 180, y: 300 },
        // Nested hierarchy in Parent A (placed far to the right so it never overlaps top-level groups)
        "c-a1x": { x: 2000, y: 0 },
        "c-a1y": { x: 2450, y: 260 },
        "c-a2": { x: 2800, y: 600 },
        // Parent B with subgroup b1
        "c-b1": { x: 4200, y: 600 },
      },
    }),
  };
}

function boxOf(model: ReturnType<typeof buildGraphModel>, id: string): GroupContainer {
  const box = model.containers.find((c) => c.id === id);
  assert.ok(box, `expected container ${id}`);
  return box;
}

function edges(box: GroupContainer, delta = { x: 0, y: 0 }) {
  const cx = box.center.x + delta.x;
  const cy = box.center.y + delta.y;
  return {
    left: cx - box.width / 2,
    right: cx + box.width / 2,
    top: cy - box.height / 2,
    bottom: cy + box.height / 2,
  };
}

test("top-level group snaps vertically and horizontally to the nearest adjacent sibling", () => {
  const bundle = makeFixture();
  assert.deepEqual(validateDataset(bundle).errors, []);
  const model = buildGraphModel(bundle);

  const far = edges(boxOf(model, "top-far"));
  const near = edges(boxOf(model, "top-near"));
  const side = edges(boxOf(model, "top-side"));
  const mover = edges(boxOf(model, "top-mover"));

  // Confirm top-far and top-near share identical vertical edges
  assert.equal(far.left, near.left);

  // Move top-mover so its left edge is 6px off from top-near/top-far's left edge
  // and its top edge is 4px off from top-side's top edge.
  const rawDelta = {
    x: near.left - mover.left + 6,
    y: side.top - mover.top - 4,
  };
  const snapped = snapGroupDrag(model, "top-mover", members(model, "top-mover"), "", rawDelta, 1);

  const after = edges(boxOf(model, "top-mover"), snapped.delta);
  assert.equal(after.left, near.left, "left edge should snap to top-near's left edge");
  assert.equal(after.top, side.top, "top edge should snap to top-side's top edge");
  assert.equal(snapped.guides.length, 2);

  const vGuide = snapped.guides.find((g) => g.axis === "vertical");
  const hGuide = snapped.guides.find((g) => g.axis === "horizontal");
  assert.ok(vGuide && hGuide);
  assert.equal(vGuide.targetId, "top-near", "must pick closer adjacent group over top-far");
  assert.equal(vGuide.at, near.left);
  assert.ok(vGuide.from < Math.min(near.top, after.top));
  assert.ok(vGuide.to > Math.max(near.bottom, after.bottom));
  assert.equal(hGuide.targetId, "top-side");
  assert.equal(hGuide.at, side.top);

  // Also check opposite-edge alignment (mover.left ↔ near.right and mover.top ↔ side.bottom)
  const crossRaw = {
    x: near.right - mover.left - 5,
    y: side.bottom - mover.top + 7,
  };
  const crossSnap = snapGroupDrag(model, "top-mover", members(model, "top-mover"), "", crossRaw, 1);
  const crossAfter = edges(boxOf(model, "top-mover"), crossSnap.delta);
  assert.equal(crossAfter.left, near.right);
  assert.equal(crossAfter.top, side.bottom);
});

test("magnetic release breaks free past 10 / zoom and scales threshold with zoom", () => {
  const model = buildGraphModel(makeFixture());
  const near = edges(boxOf(model, "top-near"));
  const mover = edges(boxOf(model, "top-mover"));
  const moverSet = members(model, "top-mover");

  // Just beyond 10px at zoom=1 -> unsnapped
  const farRaw = { x: near.left - mover.left + SNAP_SCREEN_PX + 0.5, y: 900 };
  const released = snapGroupDrag(model, "top-mover", moverSet, "", farRaw, 1);
  assert.deepEqual(released.delta, farRaw);
  assert.deepEqual(released.guides, []);

  // At zoom=0.5, world threshold is 20 -> 18 world units SHOULD snap
  const zoomedOutRaw = { x: near.left - mover.left + 18, y: 900 };
  const snappedZoomedOut = snapGroupDrag(model, "top-mover", moverSet, "", zoomedOutRaw, 0.5);
  assert.equal(edges(boxOf(model, "top-mover"), snappedZoomedOut.delta).left, near.left);
  assert.equal(snappedZoomedOut.guides.length, 1);

  // At zoom=2, world threshold is 5 -> 7 world units must NOT snap
  const zoomedInRaw = { x: near.left - mover.left + 7, y: 900 };
  const freeZoomedIn = snapGroupDrag(model, "top-mover", moverSet, "", zoomedInRaw, 2);
  assert.deepEqual(freeZoomedIn.delta, zoomedInRaw);
  assert.deepEqual(freeZoomedIn.guides, []);
});

test("nested level-1 subgroup snaps only to siblings in the same parent group", () => {
  const model = buildGraphModel(makeFixture());
  const a1 = edges(boxOf(model, "a1"));
  const a2 = edges(boxOf(model, "a2"));
  const a1x = edges(boxOf(model, "a1x"));
  const b1 = edges(boxOf(model, "b1"));
  const topNear = edges(boxOf(model, "top-near"));
  const a2Set = members(model, "a2");

  // 1) Aligning a2 inside parent-a to sibling a1's left edge -> snaps to a1
  const toSibling = { x: a1.left - a2.left + 5, y: 0 };
  const snapped = snapGroupDrag(model, "a2", a2Set, "parent-a", toSibling, 1);
  assert.equal(edges(boxOf(model, "a2"), snapped.delta).left, a1.left);
  assert.equal(snapped.guides.length, 1);
  assert.equal(snapped.guides[0].targetId, "a1");

  // 2) Aligning a2 inside parent-a to b1's edge (different parent) -> must NOT snap
  const toOtherParent = { x: b1.left - a2.left + 2, y: 200 };
  const noCrossParent = snapGroupDrag(model, "a2", a2Set, "parent-a", toOtherParent, 1);
  assert.deepEqual(noCrossParent.delta, toOtherParent);
  assert.deepEqual(noCrossParent.guides, []);

  // 3) Aligning a2 inside parent-a to top-level group's edge -> must NOT snap
  const toTopLevel = { x: topNear.left - a2.left + 2, y: 200 };
  const noTopSnap = snapGroupDrag(model, "a2", a2Set, "parent-a", toTopLevel, 1);
  assert.deepEqual(noTopSnap.delta, toTopLevel);
  assert.deepEqual(noTopSnap.guides, []);

  // 4) Aligning a2 inside parent-a to level-2 subgroup a1x's edge (child of a1, not sibling) -> must NOT snap
  // Pick a delta that hits a1x.right (which is inset inside a1, more than 10px from a1.right)
  assert.ok(Math.abs(a1x.right - a1.right) > SNAP_SCREEN_PX);
  assert.ok(Math.abs(a1x.right - a1.left) > SNAP_SCREEN_PX);
  const toNephew = { x: a1x.right - a2.left + 2, y: 200 };
  const noNephewSnap = snapGroupDrag(model, "a2", a2Set, "parent-a", toNephew, 1);
  assert.deepEqual(noNephewSnap.delta, toNephew);
  assert.deepEqual(noNephewSnap.guides, []);

  // 5) Reparenting b1 into parent-a (target = "parent-a") -> snaps to parent-a's existing children
  const b1IntoA = { x: a2.left - b1.left + 3, y: 200 };
  const snappedReparent = snapGroupDrag(model, "b1", members(model, "b1"), "parent-a", b1IntoA, 1);
  assert.equal(edges(boxOf(model, "b1"), snappedReparent.delta).left, a2.left);
  assert.equal(snappedReparent.guides[0]?.targetId, "a2");
});

test("nested level-2 subgroup snaps recursively only to sibling level-2 subgroups", () => {
  const model = buildGraphModel(makeFixture());
  const a1x = edges(boxOf(model, "a1x"));
  const a1y = edges(boxOf(model, "a1y"));
  const a2 = edges(boxOf(model, "a2"));
  const a1ySet = members(model, "a1y");

  // 1) Dragging a1y inside a1 near sibling a1x's left edge -> snaps to a1x
  const toLevel2Sibling = { x: a1x.left - a1y.left - 6, y: 0 };
  const snapped = snapGroupDrag(model, "a1y", a1ySet, "a1", toLevel2Sibling, 1);
  assert.equal(edges(boxOf(model, "a1y"), snapped.delta).left, a1x.left);
  assert.equal(snapped.guides.length, 1);
  assert.equal(snapped.guides[0].targetId, "a1x");

  // 2) Dragging a1y inside a1 to match level-1 uncle a2's left edge -> must NOT snap
  const toUncle = { x: a2.left - a1y.left + 1, y: 0 };
  const noUncleSnap = snapGroupDrag(model, "a1y", a1ySet, "a1", toUncle, 1);
  assert.deepEqual(noUncleSnap.delta, toUncle);
  assert.deepEqual(noUncleSnap.guides, []);
});

test("dragging a single concept node does not snap or emit group guides", () => {
  const model = buildGraphModel(makeFixture());
  const near = edges(boxOf(model, "top-near"));
  const conceptPt = model.points.get("c-mover")!;
  const rawDelta = { x: near.left - (conceptPt.x - 111), y: 0 };
  const res = snapGroupDrag(model, "c-mover", members(model, "c-mover"), "", rawDelta, 1);
  assert.deepEqual(res.delta, rawDelta);
  assert.deepEqual(res.guides, []);
});

test("dropping a snapped group via moveEntity lands its edge on the exact aligned coordinate", () => {
  const bundle = makeFixture();
  const model = buildGraphModel(bundle);

  // Top-level drop: align top-mover.left to top-near.left (keeping clear vertical separation)
  const near = edges(boxOf(model, "top-near"));
  const mover = edges(boxOf(model, "top-mover"));
  const rawDelta = { x: near.left - mover.left + 7, y: 0 };
  const snapped = snapGroupDrag(model, "top-mover", members(model, "top-mover"), "", rawDelta, 1);
  const movedBundle = moveEntity(bundle, model, "top-mover", "", snapped.delta);
  const afterModel = buildGraphModel(movedBundle);
  const landed = edges(boxOf(afterModel, "top-mover"));
  assert.ok(Math.abs(landed.left - near.left) < 1e-6, `expected ${landed.left} to equal ${near.left}`);

  // Nested level-2 drop: align a1y.left to a1x.left inside a1
  const a1x = edges(boxOf(afterModel, "a1x"));
  const a1y = edges(boxOf(afterModel, "a1y"));
  const nestedRaw = { x: a1x.left - a1y.left - 5, y: 0 };
  const nestedSnap = snapGroupDrag(afterModel, "a1y", members(afterModel, "a1y"), "a1", nestedRaw, 1);
  const nestedBundle = moveEntity(movedBundle, afterModel, "a1y", "a1", nestedSnap.delta);
  const nestedAfter = buildGraphModel(nestedBundle);
  const landedA1x = edges(boxOf(nestedAfter, "a1x"));
  const landedA1y = edges(boxOf(nestedAfter, "a1y"));
  assert.ok(
    Math.abs(landedA1y.left - landedA1x.left) < 1e-6,
    `expected ${landedA1y.left} to equal ${landedA1x.left}`,
  );
});
