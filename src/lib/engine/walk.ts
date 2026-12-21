import type { GraphStore } from "./graph";
import type { EdgeType, GEdge } from "./types";

/** Only relations observed in AI answers carry relevance; taxonomy and sources do not. */
export const WALK_TYPES: EdgeType[] = ["RANKED_IN", "CO_MENTIONED_WITH"];

/**
 * Personalized PageRank (random walk with restart) over observed relations.
 * restart: node ids the walker jumps back to (the seed categories).
 * hubCorrection in [0,1]: 0 = classic PPR; 1 = scores divided by sqrt(degree),
 * which stops famous hubs from absorbing all the probability mass.
 */
export function personalizedPageRank(
  g: GraphStore,
  restart: string[],
  opts: { damping?: number; iterations?: number; hubCorrection?: number } = {},
): Map<string, number> {
  const damping = opts.damping ?? 0.85;
  const iterations = opts.iterations ?? 40;
  const ids = [...g.nodes.values()].filter((n) => n.kind === "entity" || n.kind === "category").map((n) => n.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const out: Array<Array<[number, number]>> = ids.map(() => []);
  for (const e of g.edges.values()) {
    if (!WALK_TYPES.includes(e.type)) continue;
    const s = index.get(e.source);
    const t = index.get(e.target);
    if (s === undefined || t === undefined) continue;
    out[s].push([t, e.weight]);
    out[t].push([s, e.weight]);
  }
  const totals = out.map((l) => l.reduce((a, [, w]) => a + w, 0));
  const seeds = restart.map((r) => index.get(r)).filter((x): x is number => x !== undefined);
  const r = new Float64Array(ids.length);
  for (const s of seeds) r[s] = 1 / seeds.length;
  let p = Float64Array.from(r);
  for (let it = 0; it < iterations; it++) {
    const next = new Float64Array(ids.length);
    let dangling = 0;
    for (let i = 0; i < ids.length; i++) {
      if (p[i] === 0) continue;
      if (totals[i] === 0) {
        dangling += p[i];
        continue;
      }
      for (const [j, w] of out[i]) next[j] += (damping * p[i] * w) / totals[i];
    }
    for (let i = 0; i < ids.length; i++) next[i] += (1 - damping) * r[i] + damping * dangling * r[i];
    p = next;
  }
  const hc = opts.hubCorrection ?? 0;
  const res = new Map<string, number>();
  ids.forEach((id, i) => {
    const deg = Math.max(1, out[i].length);
    res.set(id, p[i] / Math.pow(deg, 0.5 * hc));
  });
  return res;
}

export interface FoundPath {
  nodes: string[];
  edges: GEdge[];
  cost: number;
}

/**
 * Strongest path (Dijkstra on -ln(weight)) from any source to target over observed relations,
 * at most maxHops edges. Category nodes other than the endpoints are allowed as pivots
 * (A -> entity -> C <- entity -> B), entities are the usual pivots.
 */
export function strongestPath(
  g: GraphStore,
  sources: string[],
  target: string,
  opts: { maxHops?: number; avoid?: Set<string> } = {},
): FoundPath | null {
  const maxHops = opts.maxHops ?? 4;
  const dist = new Map<string, number>();
  const hops = new Map<string, number>();
  const prev = new Map<string, { node: string; edge: GEdge }>();
  const queue: Array<[number, string]> = [];
  for (const s of sources) {
    dist.set(s, 0);
    hops.set(s, 0);
    queue.push([0, s]);
  }
  const done = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, u] = queue.shift()!;
    if (done.has(u)) continue;
    done.add(u);
    if (u === target) break;
    if ((hops.get(u) ?? 0) >= maxHops) continue;
    for (const e of g.edgesOf(u)) {
      if (!WALK_TYPES.includes(e.type)) continue;
      const v = e.source === u ? e.target : e.source;
      if (opts.avoid?.has(v) && v !== target) continue;
      const nd = d - Math.log(Math.max(1e-6, e.weight));
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        hops.set(v, (hops.get(u) ?? 0) + 1);
        prev.set(v, { node: u, edge: e });
        queue.push([nd, v]);
      }
    }
  }
  if (!dist.has(target) || sources.includes(target)) return null;
  const nodes = [target];
  const edges: GEdge[] = [];
  let cur = target;
  while (prev.has(cur)) {
    const p = prev.get(cur)!;
    edges.unshift(p.edge);
    nodes.unshift(p.node);
    cur = p.node;
  }
  return { nodes, edges, cost: dist.get(target)! };
}
