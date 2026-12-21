import type { GEdge, GNode, TopField } from "@/lib/engine/types";

export interface Pt {
  x: number;
  y: number;
}

export const RADIUS = 380;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Sector angle (radians) of a top-level field; the seed's own field is drawn at 12 o'clock. */
export function sectorAngle(top: string | undefined, tops: TopField[], seedTop?: string): number {
  const n = Math.max(1, tops.length);
  const idx = Math.max(0, tops.findIndex((t) => t.key === top));
  const seedIdx = Math.max(0, tops.findIndex((t) => t.key === seedTop));
  return -Math.PI / 2 + ((idx - seedIdx) * 2 * Math.PI) / n;
}

export function ringRadius(novelty: number | undefined): number {
  return 70 + Math.max(0, Math.min(1, novelty ?? 0.5)) * (RADIUS - 100);
}

const polar = (r: number, a: number): Pt => ({ x: r * Math.cos(a), y: r * Math.sin(a) });

/**
 * Places new nodes without moving existing ones.
 * Fields: angle = their top-level sector, radius = taxonomy distance from the seed.
 * Entities: between the nodes they connect, or close to the node that revealed them.
 */
export function placeNodes(
  nodes: GNode[],
  edges: GEdge[],
  existing: Map<string, Pt>,
  ctx: { tops: TopField[]; seedIds: string[]; seedTop?: string; origin?: string },
): Map<string, Pt> {
  const pos = new Map(existing);
  const n = Math.max(1, ctx.tops.length);
  const sectorWidth = (2 * Math.PI) / n;
  ctx.seedIds.forEach((id, i) => {
    if (!pos.has(id)) pos.set(id, ctx.seedIds.length === 1 ? { x: 0, y: 0 } : { x: (i === 0 ? -1 : 1) * 36, y: 0 });
  });
  for (const node of nodes) {
    if (pos.has(node.id) || node.kind !== "category") continue;
    const a = sectorAngle(node.top, ctx.tops, ctx.seedTop) + (hash(node.id) - 0.5) * sectorWidth * 0.7;
    pos.set(node.id, polar(ringRadius(node.novelty), a));
  }
  const neighbors = new Map<string, string[]>();
  for (const e of edges) {
    (neighbors.get(e.source) ?? neighbors.set(e.source, []).get(e.source)!).push(e.target);
    (neighbors.get(e.target) ?? neighbors.set(e.target, []).get(e.target)!).push(e.source);
  }
  // entities: two passes so chains settle between already placed anchors
  for (let pass = 0; pass < 3; pass++) {
    for (const node of nodes) {
      if (pos.has(node.id) || node.kind !== "entity") continue;
      const anchors = (neighbors.get(node.id) ?? []).filter((id) => pos.has(id)).map((id) => pos.get(id)!);
      if (!anchors.length && pass < 2) continue;
      const h = hash(node.id);
      if (anchors.length >= 2) {
        const c = anchors.reduce((acc, p) => ({ x: acc.x + p.x / anchors.length, y: acc.y + p.y / anchors.length }), { x: 0, y: 0 });
        pos.set(node.id, { x: c.x + (h - 0.5) * 40, y: c.y + (hash(node.id + "y") - 0.5) * 40 });
      } else {
        const base = anchors[0] ?? pos.get(ctx.origin ?? "") ?? { x: 0, y: 0 };
        const isSeed = base.x === 0 && base.y === 0;
        const r = isSeed ? 44 + h * 34 : 34 + h * 24;
        const a = h * Math.PI * 2;
        pos.set(node.id, { x: base.x + r * Math.cos(a), y: base.y + r * Math.sin(a) });
      }
    }
  }
  return relax(pos, existing);
}

/** A few rounds of pairwise repulsion for new points only; keeps labels from stacking. */
function relax(pos: Map<string, Pt>, fixed: Map<string, Pt>): Map<string, Pt> {
  const ids = [...pos.keys()];
  for (let it = 0; it < 30; it++) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = pos.get(ids[i])!;
        const b = pos.get(ids[j])!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        // Field labels are wide: keep two fields apart by an ellipse (label width × line height).
        const labels = ids[i].startsWith("category:") && ids[j].startsWith("category:");
        const rx = labels ? 104 : 30;
        const ry = labels ? 30 : 30;
        const e = Math.hypot(dx / rx, dy / ry);
        if (e >= 1) continue;
        const d = Math.hypot(dx, dy) || 0.01;
        const push = labels ? Math.min(40, ((1 - e) * ry) / 2 + 1) : (30 - d) / 2;
        // Separate labels mostly vertically (along the shorter axis), points radially.
        const ux = labels ? 0.25 * Math.sign(dx || 1) : dx / d;
        const uy = labels ? Math.sign(dy || (ids[i] < ids[j] ? 1 : -1)) : dy / d;
        const aFixed = fixed.has(ids[i]) || (a.x === 0 && a.y === 0);
        const bFixed = fixed.has(ids[j]) || (b.x === 0 && b.y === 0);
        if (!aFixed) pos.set(ids[i], { x: a.x - ux * push * (bFixed ? 2 : 1), y: a.y - uy * push * (bFixed ? 2 : 1) });
        if (!bFixed) pos.set(ids[j], { x: b.x + ux * push * (aFixed ? 2 : 1), y: b.y + uy * push * (aFixed ? 2 : 1) });
      }
    }
  }
  return pos;
}

/** Gentle curve for an edge: control point pushed away from the centre. */
export function curve(a: Pt, b: Pt): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const len = Math.hypot(mx, my) || 1;
  const bend = Math.min(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.12);
  const cx = mx + (mx / len) * bend;
  const cy = my + (my / len) * bend;
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}
