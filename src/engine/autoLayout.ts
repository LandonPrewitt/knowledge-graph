import ELK, { type ElkNode } from "elkjs/lib/elk.bundled.js";
import type { Concept, DatasetBundle, Group, Point, Subgroup } from "../schema";

export type ContainerBox = {
  id: string;
  name: string;
  depth: number;
  groupId: string;
  center: Point;
  width: number;
  height: number;
};

export type AutoLayoutResult = {
  points: Map<string, Point>;
  containers: ContainerBox[];
};

const NODE_WIDTH = 224;
const NODE_HEIGHT = 68;

const elk = new ELK();

function paddingForDepth(depth: number): { top: number; side: number } {
  if (depth === 0) return { top: 82, side: 38 };
  if (depth === 1) return { top: 56, side: 26 };
  return { top: 44, side: 20 };
}

function buildSubgroupNode(
  sg: Subgroup,
  depth: number,
  topGroupId: string,
  conceptsByContainer: Map<string, Concept[]>,
  metaByElkId: Map<string, { id: string; name: string; depth: number; groupId: string }>,
): ElkNode | null {
  const childContainers: ElkNode[] = [];
  for (const nested of sg.subgroups ?? []) {
    const built = buildSubgroupNode(
      nested,
      depth + 1,
      topGroupId,
      conceptsByContainer,
      metaByElkId,
    );
    if (built) childContainers.push(built);
  }

  const directConcepts = conceptsByContainer.get(sg.id) ?? [];
  const conceptNodes: ElkNode[] = directConcepts.map((c) => ({
    id: c.id,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
  }));

  const children = [...childContainers, ...conceptNodes];
  if (children.length === 0) return null;

  const pad = paddingForDepth(depth);
  const elkId = `cluster:${sg.id}`;
  metaByElkId.set(elkId, { id: sg.id, name: sg.name, depth, groupId: topGroupId });

  return {
    id: elkId,
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": depth % 2 === 0 ? "RIGHT" : "DOWN",
      "elk.spacing.nodeNode": depth === 1 ? "28" : "22",
      "elk.layered.spacing.nodeNodeBetweenLayers": depth === 1 ? "46" : "36",
      "elk.padding": `[top=${pad.top},left=${pad.side},bottom=${pad.side},right=${pad.side}]`,
    },
    children,
  };
}

function buildGroupNode(
  g: Group,
  conceptsByContainer: Map<string, Concept[]>,
  metaByElkId: Map<string, { id: string; name: string; depth: number; groupId: string }>,
): ElkNode {
  const childContainers: ElkNode[] = [];
  for (const sg of g.subgroups ?? []) {
    const built = buildSubgroupNode(
      sg,
      1,
      g.id,
      conceptsByContainer,
      metaByElkId,
    );
    if (built) childContainers.push(built);
  }

  // Concepts that belong directly to the top-level group (no subgroupId)
  const directConcepts = conceptsByContainer.get(`__group__:${g.id}`) ?? [];
  const conceptNodes: ElkNode[] = directConcepts.map((c) => ({
    id: c.id,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
  }));

  const pad = paddingForDepth(0);
  const elkId = `cluster:${g.id}`;
  metaByElkId.set(elkId, { id: g.id, name: g.name, depth: 0, groupId: g.id });

  return {
    id: elkId,
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.spacing.nodeNode": "36",
      "elk.layered.spacing.nodeNodeBetweenLayers": "58",
      "elk.padding": `[top=${pad.top},left=${pad.side},bottom=${pad.side},right=${pad.side}]`,
    },
    children: [...childContainers, ...conceptNodes],
  };
}

/**
 * Computes a recursive compound grouped layout using ELK layered algorithm so
 * top-level groups and arbitrarily nested subgroups are visually distinguished.
 */
export async function computeAutoLayout(
  bundle: DatasetBundle,
): Promise<AutoLayoutResult> {
  const { subject, concepts: conceptsFile, relationships: relFile } = bundle;

  const conceptsByContainer = new Map<string, Concept[]>();
  for (const c of conceptsFile.concepts) {
    const key = c.subgroupId ?? `__group__:${c.groupId}`;
    const list = conceptsByContainer.get(key) ?? [];
    list.push(c);
    conceptsByContainer.set(key, list);
  }

  const metaByElkId = new Map<
    string,
    { id: string; name: string; depth: number; groupId: string }
  >();

  const children = subject.groups.map((g) =>
    buildGroupNode(g, conceptsByContainer, metaByElkId),
  );

  const graph: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.spacing.nodeNode": "76",
      "elk.layered.spacing.nodeNodeBetweenLayers": "110",
      "elk.aspectRatio": "1.6",
    },
    children,
    edges: relFile.relationships.map((r, i) => ({
      id: `e${i}`,
      sources: [r.from],
      targets: [r.to],
    })),
  };

  const laidOut = await elk.layout(graph);

  const rawPoints = new Map<string, Point>();
  const rawContainers: {
    id: string;
    name: string;
    depth: number;
    groupId: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }[] = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  function walk(node: ElkNode, parentX: number, parentY: number) {
    for (const child of node.children ?? []) {
      const absX = parentX + (child.x ?? 0);
      const absY = parentY + (child.y ?? 0);
      const meta = metaByElkId.get(child.id);

      if (meta) {
        const w = Math.max(child.width ?? 280, NODE_WIDTH + 48);
        const h = Math.max(child.height ?? 140, NODE_HEIGHT + 72);
        rawContainers.push({
          ...meta,
          x: absX,
          y: absY,
          w,
          h,
        });
        minX = Math.min(minX, absX);
        maxX = Math.max(maxX, absX + w);
        minY = Math.min(minY, absY);
        maxY = Math.max(maxY, absY + h);
        walk(child, absX, absY);
      } else {
        const cx = absX + (child.width ?? NODE_WIDTH) / 2;
        const cy = absY + (child.height ?? NODE_HEIGHT) / 2;
        rawPoints.set(child.id, { x: cx, y: cy });
      }
    }
  }

  walk(laidOut, 0, 0);

  const offsetX = Number.isFinite(minX) ? (minX + maxX) / 2 : 0;
  const offsetY = Number.isFinite(minY) ? (minY + maxY) / 2 : 0;

  const points = new Map<string, Point>();
  for (const [id, p] of rawPoints.entries()) {
    points.set(id, { x: p.x - offsetX, y: p.y - offsetY });
  }

  const containers: ContainerBox[] = rawContainers
    .sort((a, b) => a.depth - b.depth)
    .map((c) => ({
      id: c.id,
      name: c.name,
      depth: c.depth,
      groupId: c.groupId,
      center: { x: c.x + c.w / 2 - offsetX, y: c.y + c.h / 2 - offsetY },
      width: c.w,
      height: c.h,
    }));

  return { points, containers };
}
