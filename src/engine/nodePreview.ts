import type { DatasetBundle, NodeMeaning } from "../schema";
import { buildGraphModel, type GraphModel } from "./graphModel";
import { conceptToGroup, dissolveGroup, updateConceptInBundle, updateGroupInBundle } from "./mutations";
import { groupTree, pin, place, settleEdit } from "./spatial";

export type NodePreview = {
  id: string;
  kind: "concept" | "group";
  meaning: NodeMeaning;
  name: string;
  groupId?: string;
  newGroupName?: string;
  newGroupMeaning?: NodeMeaning;
};

export function hasChildren(model: GraphModel, id: string) {
  return !!groupTree(model.subject.groups).get(id)?.group.subgroups?.length ||
    model.concepts.some(c => c.groupPathIds.includes(id));
}

export function convertNode(bundle: DatasetBundle, model: GraphModel, id: string, remove = false) {
  const group = model.entityById.get(id)!.kind === "group";
  let next = group ? dissolveGroup(bundle, id, !remove) : conceptToGroup(bundle, id);
  if (group && !remove && hasChildren(model, id)) {
    const b = model.boundsById.get(id)!;
    next = place(next, id, { x: b.center.x, y: b.center.y - b.halfH - 46 });
  }
  return settleEdit(next, model, id);
}

export function previewNode(bundle: DatasetBundle, model: GraphModel, draft: NodePreview | undefined,
  insertionPoint: (parent: string) => { x: number; y: number }): GraphModel {
  if (!draft) return model;
  const { id, name, meaning, kind, newGroupName, newGroupMeaning } = draft;
  const entity = model.entityById.get(id);
  if (!entity) return model;
  const concept = model.conceptById.get(id);
  const parent = concept?.subgroupId ?? concept?.groupId ?? "";
  const groupId = draft.groupId ?? parent;
  const moved = concept && (groupId !== parent || newGroupName?.trim());
  if (!moved && kind === entity.kind) {
    if (name === entity.name && meaning === entity.meaning) return model;
    // Preserve exact auto-layout geometry while typing or switching meaning.
    const entityById = new Map(model.entityById);
    entityById.set(id, { ...entity, name, meaning });
    const concepts = model.concepts.map(c => c.id === id ? { ...c, name, meaning } : c);
    return { ...model, entityById, concepts,
      conceptById: new Map(concepts.map(c => [c.id, c])),
      containers: model.containers.map(b => b.id === id ? { ...b, name } : b) };
  }
  const pinned = pin(bundle, model);
  let next = concept
    ? updateConceptInBundle(pinned, id, { ...concept, name, meaning, groupId, newGroupName, newGroupMeaning })
    : updateGroupInBundle(pinned, id, { ...entity, name, meaning });
  if (moved) next = settleEdit(place(next, id, insertionPoint(newGroupName ? "" : groupId)), model, id);
  if (kind !== entity.kind) next = convertNode(next, model, id);
  return buildGraphModel(next);
}
