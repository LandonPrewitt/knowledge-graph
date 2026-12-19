import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import {
  AttachmentSchema,
  ConceptsFileSchema,
  RelationshipsFileSchema,
  SafeFilenameSchema,
  SourceSchema,
  SubjectSchema,
  getSourceUrl,
  isUnresolvedSource,
  validateDataset,
  type Attachment,
  type DatasetBundle,
  type Source,
} from "../src/schema/index.ts";
import { buildGraphModel } from "../src/engine/graphModel.ts";
import {
  addNodeToBundle,
  addRelationshipToBundle,
  collectAttachmentFilenames,
  conceptToGroup,
  dissolveGroup,
  updateConceptInBundle,
  updateGroupInBundle,
  updateRelationshipInBundle,
} from "../src/engine/mutations.ts";
import { copyNode, pasteNode } from "../src/engine/clipboard.ts";
import {
  createStorageMiddleware,
  resolveSafeAttachmentPath,
} from "../vite-plugin-kg-storage.ts";

const att1: Attachment = {
  id: "att-1",
  filename: "test-map-att-1.png",
  mimeType: "image/png",
  name: "Architecture diagram.png",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const att2: Attachment = {
  id: "att-2",
  filename: "test-map-att-2.webp",
  mimeType: "image/webp",
  name: "Attention heatmap.webp",
};

const attRel: Attachment = {
  id: "att-rel-1",
  filename: "test-map-att-rel-1.jpg",
  mimeType: "image/jpeg",
};

const multiLinks: Source[] = [
  { url: "https://arxiv.org/abs/1706.03762" },
  { url: "https://pytorch.org/docs/stable/generated/torch.nn.MultiheadAttention.html", label: "PyTorch Docs" },
  {
    status: "verified",
    title: "Attention Is All You Need",
    publisher: "arXiv",
    kind: "paper",
    url: "https://proceedings.neurips.cc/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html",
  },
  { status: "verified", url: "https://jalammar.github.io/illustrated-transformer/" },
];

// 1. Schema validation & path safety
assert.equal(SafeFilenameSchema.safeParse("test-map-att-1.png").success, true);
for (const bad of ["../subject.json", "a/b.png", "a\\b.png", ".hidden.png", "foo..bar.png", ""]) {
  assert.equal(SafeFilenameSchema.safeParse(bad).success, false, `Expected reject: ${bad}`);
}

assert.equal(AttachmentSchema.safeParse(att1).success, true);
assert.equal(AttachmentSchema.safeParse({ ...att1, filename: "../evil.png" }).success, false);

for (const link of multiLinks) {
  assert.equal(SourceSchema.safeParse(link).success, true);
  assert.ok(getSourceUrl(link));
  assert.equal(isUnresolvedSource(link), false);
}
const legacyUnresolved: Source = { status: "unresolved", note: "Pending review" };
assert.equal(SourceSchema.safeParse(legacyUnresolved).success, true);
assert.equal(getSourceUrl(legacyUnresolved), null);
assert.equal(isUnresolvedSource(legacyUnresolved), true);

function makeBundle(): DatasetBundle {
  return {
    subject: SubjectSchema.parse({
      schemaVersion: 1,
      slug: "test-map",
      title: "Test Map",
      scope: "Attachment and link test scope",
      omissions: [],
      learningGoals: ["Verify attachments and simplified links"],
      groups: [
        {
          id: "core",
          name: "Core",
          meaning: "concept",
          sources: [{ url: "https://example.org/core" }],
          attachments: [att1],
          subgroups: [
            {
              id: "sub",
              name: "Sub",
              meaning: "concept",
              sources: [{ url: "https://example.org/sub" }],
              attachments: [att2],
            },
          ],
        },
      ],
    }),
    concepts: ConceptsFileSchema.parse({
      concepts: [
        {
          id: "transformer",
          name: "Transformer",
          groupId: "core",
          definition: "Sequence architecture built around self-attention layers.",
          sources: multiLinks,
          attachments: [att1, att2],
          parentTags: [],
        },
        {
          id: "attention",
          name: "Attention",
          groupId: "core",
          subgroupId: "sub",
          definition: "Weighted aggregation over values guided by query-key similarity.",
          sources: [{ status: "unresolved", note: "Legacy source still accepted" }],
          parentTags: [],
        },
      ],
    }),
    relationships: RelationshipsFileSchema.parse({
      relationships: [
        {
          id: "transformer-uses-attention",
          from: "transformer",
          to: "attention",
          direction: "one",
          label: "uses",
          explanation: "Stacks multi-head attention blocks across layers.",
          sources: [
            { url: "https://arxiv.org/abs/1706.03762" },
            { url: "https://example.com/notes", label: "Notes" },
          ],
          attachments: [attRel],
        },
      ],
    }),
    taxonomy: { categories: [] },
  };
}

let bundle = makeBundle();
assert.equal(validateDataset(bundle, { expectedSlug: "test-map" }).ok, true);

// Default empty arrays when omitted from legacy JSON
assert.deepEqual(bundle.concepts.concepts[1]!.attachments, []);

// 2. GraphModel surfaces attachments & sources on concepts, groups, and subgroups
let model = buildGraphModel(bundle);
assert.equal(model.conceptById.get("transformer")!.attachments.length, 2);
assert.equal(model.conceptById.get("transformer")!.sources.length, 4);
assert.equal(model.entityById.get("core")!.attachments.length, 1);
assert.equal(model.entityById.get("sub")!.attachments.length, 1);
assert.equal(model.relationships[0]!.attachments.length, 1);
assert.equal(model.relationships[0]!.sources.length, 2);

// 3. Mutations preserve & update attachments and multiple links
const added = addNodeToBundle(
  bundle,
  {
    name: "KV Cache",
    groupId: "core",
    aliases: [],
    definition: "Caches past key and value tensors during decoding.",
    sources: [{ url: "https://huggingface.co/docs/transformers/kv_cache" }],
    attachments: [att2],
    parentTags: [],
  },
  "concept",
);
bundle = added.bundle;
const kvNode = bundle.concepts.concepts.find((c) => c.id === added.id)!;
assert.equal(kvNode.attachments.length, 1);
assert.equal(kvNode.sources.length, 1);

bundle = updateConceptInBundle(bundle, added.id, {
  name: "KV Cache",
  groupId: "core",
  aliases: [],
  definition: "Caches past key and value tensors during autoregressive decoding.",
  sources: [
    { url: "https://huggingface.co/docs/transformers/kv_cache" },
    { url: "https://vllm.ai/" },
  ],
  attachments: [att1, att2],
  parentTags: [],
});
const updatedKv = bundle.concepts.concepts.find((c) => c.id === added.id)!;
assert.equal(updatedKv.sources.length, 2);
assert.equal(updatedKv.attachments.length, 2);

// Concept <-> Group conversions preserve attachments and links
bundle = conceptToGroup(bundle, added.id);
const asGroupModel = buildGraphModel(bundle);
assert.equal(asGroupModel.entityById.get(added.id)!.kind, "group");
assert.equal(asGroupModel.entityById.get(added.id)!.attachments.length, 2);
assert.equal(asGroupModel.entityById.get(added.id)!.sources.length, 2);

bundle = updateGroupInBundle(bundle, added.id, {
  name: "KV Cache Group",
  aliases: [],
  definition: "Caching strategies for decoding.",
  sources: [{ url: "https://vllm.ai/" }],
  attachments: [att1],
  parentTags: [],
});
assert.equal(buildGraphModel(bundle).entityById.get(added.id)!.attachments.length, 1);

bundle = dissolveGroup(bundle, added.id, true);
const backToConcept = bundle.concepts.concepts.find((c) => c.id === added.id)!;
assert.equal(backToConcept.attachments.length, 1);
assert.equal(backToConcept.sources.length, 1);

// Relationship add & update with multiple links and attachments
bundle = addRelationshipToBundle(bundle, {
  from: added.id,
  to: "attention",
  direction: "one",
  label: "accelerates",
  explanation: "Avoids recomputing attention keys and values for previous tokens.",
  sources: [{ url: "https://example.org/kv-speedup" }],
  attachments: [attRel],
});
const newRel = bundle.relationships.relationships.at(-1)!;
assert.equal(newRel.sources.length, 1);
assert.equal(newRel.attachments.length, 1);

bundle = updateRelationshipInBundle(bundle, newRel, {
  ...newRel,
  sources: [
    { url: "https://example.org/kv-speedup" },
    { url: "https://example.org/paged-attention" },
  ],
  attachments: [att1, attRel],
});
assert.equal(bundle.relationships.relationships.at(-1)!.sources.length, 2);
assert.equal(bundle.relationships.relationships.at(-1)!.attachments.length, 2);

// Copy/paste preserves attachments & links
model = buildGraphModel(bundle);
const clip = copyNode(bundle, model, "transformer");
const pasted = pasteNode(bundle, model, clip, { x: 400, y: 400 });
const pastedConcept = pasted.bundle.concepts.concepts.find((c) => c.id === pasted.id)!;
assert.equal(pastedConcept.attachments.length, 2);
assert.equal(pastedConcept.sources.length, 4);

const referenced = collectAttachmentFilenames(bundle);
assert.deepEqual(
  [...referenced].sort(),
  ["test-map-att-1.png", "test-map-att-2.webp", "test-map-att-rel-1.jpg"],
);
assert.equal(validateDataset(bundle, { expectedSlug: "test-map" }).ok, true);

// 4. Live HTTP round-trip & path traversal safety for attachment endpoints
async function runHttpChecks() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "kg-att-test-"));
  const prevDataDir = process.env.KG_DATA_DIR;
  process.env.KG_DATA_DIR = tmpDir;

  // Direct path safety helper checks
  const graphsDir = path.join(tmpDir, "graphs");
  assert.equal(resolveSafeAttachmentPath(graphsDir, "my-map", "../subject.json"), null);
  assert.equal(resolveSafeAttachmentPath(graphsDir, "../evil", "a.png"), null);
  assert.equal(resolveSafeAttachmentPath(graphsDir, "my-map", "sub/a.png"), null);
  assert.ok(resolveSafeAttachmentPath(graphsDir, "my-map", "my-map-att-1.png"));

  const middleware = createStorageMiddleware(path.resolve(import.meta.dirname, ".."));
  const server = http.createServer((req, res) => {
    middleware(req, res, () => {
      res.statusCode = 404;
      res.end("not handled");
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // Create a local graph first
    const createRes = await fetch(`${baseUrl}/api/graphs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Visual Test" }),
    });
    assert.equal(createRes.status, 200);
    const created = (await createRes.json()) as { slug: string };
    const slug = created.slug;

    // Upload binary PNG attachment
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const uploadRes = await fetch(`${baseUrl}/api/graphs/${slug}/attachments`, {
      method: "POST",
      headers: {
        "Content-Type": "image/png",
        "X-Attachment-Name": encodeURIComponent("pasted diagram.png"),
      },
      body: pngBytes,
    });
    assert.equal(uploadRes.status, 200);
    const uploaded = (await uploadRes.json()) as { ok: boolean; attachment: Attachment };
    assert.equal(uploaded.ok, true);
    assert.equal(uploaded.attachment.mimeType, "image/png");
    assert.equal(uploaded.attachment.name, "pasted diagram.png");
    assert.equal(AttachmentSchema.safeParse(uploaded.attachment).success, true);

    // Upload JSON base64 WebP attachment
    const webpBytes = Buffer.from("RIFFxxxxWEBPVP8 ");
    const uploadJsonRes = await fetch(`${baseUrl}/api/graphs/${slug}/attachments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: `data:image/webp;base64,${webpBytes.toString("base64")}`,
        name: "clip.webp",
      }),
    });
    assert.equal(uploadJsonRes.status, 200);
    const uploadedJson = (await uploadJsonRes.json()) as { ok: boolean; attachment: Attachment };
    assert.equal(uploadedJson.attachment.mimeType, "image/webp");

    // GET uploaded attachment returns exact bytes & security headers
    const getRes = await fetch(
      `${baseUrl}/api/graphs/${slug}/attachments/${encodeURIComponent(uploaded.attachment.filename)}`,
    );
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get("content-type"), "image/png");
    assert.equal(getRes.headers.get("x-content-type-options"), "nosniff");
    const downloaded = Buffer.from(await getRes.arrayBuffer());
    assert.deepEqual(downloaded, pngBytes);

    // Clone copies attachments folder to target graph
    const cloneRes = await fetch(`${baseUrl}/api/graphs/${slug}/clone`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetSlug: `${slug}-copy`, targetTitle: "Visual Test Copy" }),
    });
    assert.equal(cloneRes.status, 200);
    const clonedGetRes = await fetch(
      `${baseUrl}/api/graphs/${slug}-copy/attachments/${encodeURIComponent(uploaded.attachment.filename)}`,
    );
    assert.equal(clonedGetRes.status, 200);
    assert.deepEqual(Buffer.from(await clonedGetRes.arrayBuffer()), pngBytes);

    // Reject path traversal & unsupported MIME types
    const traversalGet = await fetch(
      `${baseUrl}/api/graphs/${slug}/attachments/${encodeURIComponent("../subject.json")}`,
    );
    assert.equal(traversalGet.status, 400);

    const traversalDelete = await fetch(
      `${baseUrl}/api/graphs/${slug}/attachments/${encodeURIComponent("../subject.json")}`,
      { method: "DELETE" },
    );
    assert.equal(traversalDelete.status, 400);

    const badMimeRes = await fetch(`${baseUrl}/api/graphs/${slug}/attachments`, {
      method: "POST",
      headers: { "Content-Type": "text/html" },
      body: "<script>alert(1)</script>",
    });
    assert.equal(badMimeRes.status, 415);

    // DELETE removes file and ignores ENOENT on repeat
    const del1 = await fetch(
      `${baseUrl}/api/graphs/${slug}/attachments/${encodeURIComponent(uploaded.attachment.filename)}`,
      { method: "DELETE" },
    );
    assert.equal(del1.status, 200);

    const getAfterDel = await fetch(
      `${baseUrl}/api/graphs/${slug}/attachments/${encodeURIComponent(uploaded.attachment.filename)}`,
    );
    assert.equal(getAfterDel.status, 404);

    const del2 = await fetch(
      `${baseUrl}/api/graphs/${slug}/attachments/${encodeURIComponent(uploaded.attachment.filename)}`,
      { method: "DELETE" },
    );
    assert.equal(del2.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevDataDir === undefined) delete process.env.KG_DATA_DIR;
    else process.env.KG_DATA_DIR = prevDataDir;
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

await runHttpChecks();
console.log("All attachments and links tests passed.");
