import ELK, { type ElkNode } from "elkjs/lib/elk.bundled.js";
import type { DatasetBundle, Point } from "../schema";

export type GroupBox = {
  center: Point;
  width: number;
  height: number;
};

export type AutoLayoutResult = {
  points: Map<string, Point>;
  groupBoxes: Map<string, GroupBox>;
};

const NODE_WIDTH = 224;
const NODE_HEIGHT = 68;
const GROUP_TOP_PAD = 96;
const GROUP_PAD = 48;

const elk = new ELK();

/**
 * Computes a compound grouped layout using ELK layered algorithm so newly
 * generated subjects lay out cleanly without hand-tuned coordinates.
 */
export async function computeAutoLayout(
  bundle: DatasetBundle,
): Promise<AutoLayoutResult> {
  const { subject, concepts: conceptsFile, relationships: relFile } = bundle;

  const conceptsByGroup = new Map<string, typeof conceptsFile.concepts>();
  for (const g of subject.groups) {
    conceptsByGroup.set(g.id, []);
  }
  for (const c of conceptsFile.concepts) {
    const list = conceptsByGroup.get(c.groupId);
    if (list) list.push(c);
  }

  const children: ElkNode[] = subject.groups.map((g) => {
    const members = conceptsByGroup.get(g.id) ?? [];
    return {
      id: `group:${g.id}`,
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": "RIGHT",
        "elk.spacing.nodeNode": "34",
        "elk.layered.spacing.nodeNodeBetweenLayers": "64",
        "elk.padding": `[top=${GROUP_TOP_PAD},left=${GROUP_PAD},bottom=${GROUP_PAD},right=${GROUP_PAD}]`,
      },
      children: members.map((c) => ({
        id: c.id,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
      })),
    };
  });

  const graph: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.spacing.nodeNode": "80",
      "elk.layered.spacing.nodeNodeBetweenLayers": "120",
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
  const rawBoxes = new Map<string, { x: number; y: number; w: number; h: number }>();

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const groupNode of laidOut.children ?? []) {
    const gx = groupNode.x ?? 0;
    const gy = groupNode.y ?? 0;
    const gw = Math.max(groupNode.width ?? 320, NODE_WIDTH + GROUP_PAD * 2);
    const gh = Math.max(groupNode.height ?? 200, NODE_HEIGHT + GROUP_TOP_PAD + GROUP_PAD);
    const groupId = groupNode.id.replace(/^group:/, "");

    rawBoxes.set(groupId, { x: gx, y: gy, w: gw, h: gh });
    minX = Math.min(minX, gx);
    maxX = Math.max(maxX, gx + gw);
    minY = Math.min(minY, gy);
    maxY = Math.max(maxY, gy + gh);

    for (const child of groupNode.children ?? []) {
      const cx = gx + (child.x ?? 0) + (child.width ?? NODE_WIDTH) / 2;
      const cy = gy + (child.y ?? 0) + (child.height ?? NODE_HEIGHT) / 2;
      rawPoints.set(child.id, { x: cx, y: cy });
    }
  }

  // Re-center around (0, 0)
  const offsetX = Number.isFinite(minX) ? (minX + maxX) / 2 : 0;
  const offsetY = Number.isFinite(minY) ? (minY + maxY) / 2 : 0;

  const points = new Map<string, Point>();
  for (const [id, p] of rawPoints.entries()) {
    points.set(id, { x: p.x - offsetX, y: p.y - offsetY });
  }

  const groupBoxes = new Map<string, GroupBox>();
  for (const [id, b] of rawBoxes.entries()) {
    groupBoxes.set(id, {
      center: { x: b.x + b.w / 2 - offsetX, y: b.y + b.h / 2 - offsetY },
      width: b.w,
      height: b.h,
    });
  }

  return { points, groupBoxes };
}
