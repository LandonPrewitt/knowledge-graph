import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { copyNode, pasteNode } from "../src/engine/clipboard";
import { buildGraphModel } from "../src/engine/graphModel";
import {
  addNodeToBundle, addQaOrNoteToBundle, conceptToGroup, dissolveGroup,
  updateConceptInBundle, updateGroupInBundle, type ConceptDraft,
} from "../src/engine/mutations";
import { previewNode } from "../src/engine/nodePreview";
import {
  ConceptsFileSchema, RelationshipsFileSchema, SubjectSchema, TaxonomyFileSchema,
  validateDataset, type DatasetBundle,
} from "../src/schema";
import { isVisualId, visualIds, visualName } from "../src/visuals/catalog";

function read(name: string) {
  return JSON.parse(readFileSync(new URL(`../demo/ml-llm/${name}.json`, import.meta.url), "utf8"));
}

function graph(visuals: unknown = ["kv-cache"]): DatasetBundle {
  return {
    subject: SubjectSchema.parse({
      schemaVersion: 1, slug: "map", title: "Map", scope: "Test", learningGoals: ["Try"],
      groups: [{ id: "outer", name: "Outer", visuals: ["pretraining"],
        subgroups: [{ id: "inner", name: "Inner", visuals: ["distillation"] }] }],
    }),
    concepts: ConceptsFileSchema.parse({ concepts: [
      { id: "leaf", name: "Leaf", groupId: "outer", subgroupId: "inner", visuals },
      { id: "plain", name: "Plain", groupId: "outer" },
    ] }),
    relationships: RelationshipsFileSchema.parse({ relationships: [] }),
    taxonomy: TaxonomyFileSchema.parse({ categories: [] }),
  };
}
const concept = (bundle: DatasetBundle, id = "leaf") => bundle.concepts.concepts.find(c => c.id === id)!;
const draft = (extra: Partial<ConceptDraft> = {}): ConceptDraft => ({
  name: "Leaf", aliases: [], groupId: "inner", definition: "", sources: [], parentTags: [], ...extra,
});

test("the demo puts each visual on its own node", () => {
  const { concepts } = ConceptsFileSchema.parse(read("concepts"));
  assert.deepEqual(
    Object.fromEntries(concepts.filter(c => c.visuals).map(c => [c.id, c.visuals])),
    {
      llm: ["next-word-prediction"],
      pretraining: ["pretraining"],
      "mixture-of-experts": ["mixture-of-experts"],
      "fine-tuning": ["fine-tuning"],
      grpo: ["learning-from-rewards"],
      distillation: ["distillation"],
      quantization: ["quantization"],
      "kv-cache": ["kv-cache"],
    },
  );
  assert.deepEqual(concepts.flatMap(c => c.visuals ?? []).sort(), [...visualIds].sort());
});

test("the field is optional, must hold slugs, and drops repeats", () => {
  assert.ok(!("visuals" in concept(graph(), "plain")));
  assert.deepEqual(concept(graph(["kv-cache", "quantization", "kv-cache"])).visuals, ["kv-cache", "quantization"]);
  assert.throws(() => graph("kv-cache"));
  assert.throws(() => graph(["KV cache"]));
});

test("a map saved with the retired extensionId still loads", () => {
  const subject = SubjectSchema.parse({ ...graph().subject, extensionId: "ml-llm" });
  assert.ok(!("extensionId" in subject));
});

test("an unknown visual loads with a warning that names the node", () => {
  const bundle = graph(["kv-cache", "from-the-future"]);
  bundle.subject.groups[0].subgroups![0].visuals = ["constructor"];
  const result = validateDataset(bundle);
  assert.ok(result.ok);
  const warnings = result.warnings.filter(w => w.code === "UNKNOWN_VISUAL");
  assert.deepEqual(warnings.map(w => w.file), ["concepts.json", "subject.json"]);
  assert.match(warnings[0].message, /"leaf".*"from-the-future"/);
  assert.match(warnings[1].message, /"inner".*"constructor"/);
  assert.equal(isVisualId("from-the-future"), false);
  assert.equal(visualName("from-the-future"), "from-the-future");
  assert.deepEqual(buildGraphModel(bundle).conceptById.get("leaf")!.visuals, ["kv-cache", "from-the-future"]);
});

test("the model lists visuals for concepts, groups and subgroups", () => {
  const { entityById } = buildGraphModel(graph());
  assert.deepEqual(
    ["leaf", "plain", "outer", "inner"].map(id => entityById.get(id)!.visuals),
    [["kv-cache"], [], ["pretraining"], ["distillation"]],
  );
});

test("editing a node adds, keeps and removes visuals", () => {
  const added = updateConceptInBundle(graph(), "leaf", draft({ visuals: ["kv-cache", "quantization"] }));
  assert.deepEqual(concept(added).visuals, ["kv-cache", "quantization"]);
  assert.deepEqual(concept(updateConceptInBundle(added, "leaf", draft())).visuals, ["kv-cache", "quantization"]);
  const removed = updateConceptInBundle(added, "leaf", draft({ visuals: [] }));
  assert.ok(!JSON.stringify(concept(removed)).includes("visuals"));
  assert.deepEqual(concept(addQaOrNoteToBundle(graph(), "leaf", { kind: "note", text: "Hi" })).visuals, ["kv-cache"]);

  const group = { name: "Inner", aliases: [], sources: [], parentTags: [] };
  const inner = (b: DatasetBundle) => b.subject.groups[0].subgroups![0].visuals;
  assert.deepEqual(inner(updateGroupInBundle(graph(), "inner", { ...group, visuals: ["kv-cache"] })), ["kv-cache"]);
  assert.deepEqual(inner(updateGroupInBundle(graph(), "inner", group)), ["distillation"]);
  assert.equal(inner(updateGroupInBundle(graph(), "inner", { ...group, visuals: [] })), undefined);
});

test("new nodes of either kind keep the chosen visuals", () => {
  for (const kind of ["concept", "group"] as const) {
    const { bundle, id } = addNodeToBundle(graph(), draft({ name: "New", visuals: ["pretraining"] }), kind);
    assert.deepEqual(buildGraphModel(bundle).entityById.get(id)!.visuals, ["pretraining"], kind);
  }
});

test("visuals survive converting to a group and back, and the live preview", () => {
  const group = conceptToGroup(graph(), "leaf");
  assert.deepEqual(buildGraphModel(group).entityById.get("leaf")!.visuals, ["kv-cache"]);
  assert.deepEqual(concept(dissolveGroup(group, "leaf", true)).visuals, ["kv-cache"]);

  const bundle = graph(), model = buildGraphModel(bundle);
  const preview = previewNode(bundle, model,
    { id: "leaf", kind: "group", meaning: "concept", name: "Leaf" }, () => ({ x: 0, y: 0 }));
  assert.deepEqual(preview.entityById.get("leaf")!.visuals, ["kv-cache"]);
});

test("visuals survive copy and paste, and a save to disk", () => {
  const bundle = graph(), model = buildGraphModel(bundle);
  const pasted = pasteNode(bundle, model, copyNode(bundle, model, "outer"), { x: 0, y: 0 });
  const copy = buildGraphModel(pasted.bundle).entityById;
  assert.deepEqual(copy.get(pasted.id)!.visuals, ["pretraining"]);
  assert.deepEqual(copy.get("inner-2")!.visuals, ["distillation"]);
  assert.deepEqual(copy.get("leaf-2")!.visuals, ["kv-cache"]);

  const saved = JSON.parse(JSON.stringify(pasted.bundle));
  assert.deepEqual(concept({ ...saved, concepts: ConceptsFileSchema.parse(saved.concepts) }, "leaf-2").visuals, ["kv-cache"]);
  assert.deepEqual(SubjectSchema.parse(saved.subject).groups[1].visuals, ["pretraining"]);
});
