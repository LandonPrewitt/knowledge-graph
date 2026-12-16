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

const NODE_WIDTH = 222;
const NODE_HEIGHT = 66;

const elk = new ELK();

function paddingForDepth(depth: number): { top: number; side: number; bottom: number } {
  if (depth === 0) return { top: 62, side: 22, bottom: 22 };
  if (depth === 1) return { top: 42, side: 16, bottom: 16 };
  return { top: 34, side: 12, bottom: 12 };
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


  const pad = paddingForDepth(depth);
  const elkId = `cluster:${sg.id}`;
  metaByElkId.set(elkId, { id: sg.id, name: sg.name, depth, groupId: topGroupId });

  return {
    id: elkId,
    ...(children.length ? {} : { width: 260, height: 120 }),
    layoutOptions: {
      "elk.algorithm": "rectpacking",
      "elk.aspectRatio": childContainers.length > 0 ? "1.6" : "1.8",
      "elk.spacing.nodeNode": depth === 1 ? "16" : "12",
      "elk.padding": `[top=${pad.top},left=${pad.side},bottom=${pad.bottom},right=${pad.side}]`,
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
    ...(childContainers.length || conceptNodes.length ? {} : { width: 280, height: 150 }),
    layoutOptions: {
      "elk.algorithm": "rectpacking",
      "elk.aspectRatio": "1.55",
      "elk.spacing.nodeNode": "18",
      "elk.padding": `[top=${pad.top},left=${pad.side},bottom=${pad.bottom},right=${pad.side}]`,
    },
    children: [...childContainers, ...conceptNodes],
  };
}

/**
 * Computes a compact, dense recursive compound layout using ELK rectpacking so
 * groups and arbitrarily nested subgroups pack tightly with minimal panning.
 */
export async function computeAutoLayout(
  bundle: DatasetBundle,
): Promise<AutoLayoutResult> {
  const { subject, concepts: conceptsFile } = bundle;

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

  for (const c of conceptsFile.concepts) {
    if (!c.groupId) children.push({ id: c.id, width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  const graph: ElkNode = {
    id: "layout:root",
    layoutOptions: {
      "elk.algorithm": "rectpacking",
      "elk.aspectRatio": "1.65",
      "elk.spacing.nodeNode": "34",
      "elk.padding": "[top=0,left=0,bottom=0,right=0]",
    },
    children,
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
        const w = Math.max(child.width ?? 260, NODE_WIDTH + 24);
        const h = Math.max(child.height ?? 110, NODE_HEIGHT + 44);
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
