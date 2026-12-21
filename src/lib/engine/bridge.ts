import type { Api } from "../genrank/api";
import { GraphStore, nodeId } from "./graph";
import { geometricMean } from "./score";
import { getTaxonomy } from "./seed";
import { annotate, topFields } from "./annotate";
import type { Fragment, GEdge, PathStep, TopField } from "./types";
import { explain } from "./wander";
import { strongestPath } from "./walk";

export interface BridgePath {
  steps: PathStep[];
  strength: number;
  why: string;
}

export interface BridgeResult {
  from: string;
  to: string;
  paths: BridgePath[];
  /** Weak, clearly labelled fallback: domains cited for both fields. */
  sharedSources: Array<{ domain: string; type?: string; answersA: number; answersB: number }>;
  fragment: Fragment;
  tops: TopField[];
  treeDistance: number;
  trace: string[];
  calls: number;
}

const GENERIC_SOURCE_TYPES = new Set(["portal", "reference", "social"]);

/**
 * Bridge: find observed relation paths between two distant fields.
 * Bidirectional: read both co-mention graphs, open the strongest entities on each side
 * (overview lists every field they are ranked in and who they are named with), then search
 * for the strongest paths A → … → B, up to 5 hops, over observed relations only.
 * Up to three paths are returned, each forced through a different first pivot (path diversity).
 */
export async function findBridge(api: Api, from: string, to: string, opts: { perSide?: number } = {}): Promise<BridgeResult> {
  const tax = await getTaxonomy(api);
  if (!tax.get(from) || !tax.get(to)) throw new Error("UNKNOWN_SEED");
  const g = new GraphStore(tax);
  const before = api.usage().calls;
  const trace: string[] = [];
  const [ga, gb] = await Promise.all([api.categoryGraph(from), api.categoryGraph(to)]);
  g.addCategoryGraph(ga);
  g.addCategoryGraph(gb);
  trace.push(`'${tax.get(from)!.name}', '${tax.get(to)!.name}' 두 분야의 관계망을 양쪽에서 읽었습니다.`);

  const A = nodeId("category", from);
  const B = nodeId("category", to);
  const perSide = opts.perSide ?? 4;
  const opened = new Set<string>();
  const open = async (ids: string[]) => {
    const fresh = ids.filter((id) => !opened.has(id));
    fresh.forEach((id) => opened.add(id));
    const res = await Promise.allSettled(fresh.map((id) => api.entityOverview(id)));
    res.forEach((r) => r.status === "fulfilled" && g.addOverview(r.value));
    return fresh.length;
  };
  const pick = (nodes: typeof ga.nodes) =>
    [...nodes].sort((a, b) => (b.answers ?? 0) - (a.answers ?? 0)).slice(0, perSide).map((n) => n.id);

  // Round 1: the strongest entities on each side.
  const n1 = await open([...pick(ga.nodes), ...pick(gb.nodes)]);
  trace.push(`양쪽의 대표 대상 ${n1}개를 열어 다른 분야와의 관계를 확인했습니다.`);

  // Rounds 2–3 (only while still disconnected): grow each side through the strongest outsiders
  // it is named with. Opened outsiders join their side, so the frontiers walk toward each other.
  const HOPS = 6;
  const sideA = new Set(ga.nodes.map((n) => n.id));
  const sideB = new Set(gb.nodes.map((n) => n.id));
  const outsiders = (side: Set<string>, other: Set<string>) => {
    const best = new Map<string, number>();
    for (const id of side) {
      if (!opened.has(id)) continue;
      for (const e of g.edgesOf(nodeId("entity", id))) {
        if (e.type !== "CO_MENTIONED_WITH") continue;
        const o = (e.source === nodeId("entity", id) ? e.target : e.source).slice("entity:".length);
        if (side.has(o) || opened.has(o)) continue;
        // an entity the other side already knows is the best meeting point
        best.set(o, Math.max(best.get(o) ?? 0, e.weight * (other.has(o) ? 2 : 1)));
      }
    }
    return [...best.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([id]) => id);
  };
  for (let round = 2; round <= 3 && !strongestPath(g, [A], B, { maxHops: HOPS }); round++) {
    const oa = outsiders(sideA, sideB);
    const ob = outsiders(sideB, sideA);
    const n = await open([...oa, ...ob]);
    oa.forEach((id) => sideA.add(id));
    ob.forEach((id) => sideB.add(id));
    if (!n) break;
    trace.push(`아직 이어지지 않아, 양쪽 바깥에서 함께 언급된 대상 ${n}개를 더 열었습니다 (${round}번째).`);
  }

  const paths: BridgePath[] = [];
  const avoid = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const p = strongestPath(g, [A], B, { maxHops: HOPS, avoid });
    if (!p) break;
    const steps: PathStep[] = p.nodes.map((id, k) => ({ node: g.nodes.get(id)!, edge: k === 0 ? undefined : p.edges[k - 1] }));
    paths.push({ steps, strength: geometricMean(p.edges.map((e: GEdge) => e.weight)), why: explain(steps, tax) });
    if (p.nodes.length > 2) avoid.add(p.nodes[1]);
  }
  trace.push(paths.length ? `관측된 관계만으로 이어진 경로 ${paths.length}개를 찾았습니다.` : "관측된 관계만으로 이어진 경로를 찾지 못했습니다.");

  // Shared cited domains, excluding generic portals/encyclopedias (they are cited for everything).
  const domA = new Map((ga.sources?.domains ?? []).map((d) => [d.domain, d]));
  const sharedSources = (gb.sources?.domains ?? [])
    .filter((d) => domA.has(d.domain) && !GENERIC_SOURCE_TYPES.has(d.type ?? ""))
    .map((d) => ({ domain: d.domain, type: d.type ?? undefined, answersA: domA.get(d.domain)!.answers ?? 0, answersB: d.answers ?? 0 }));

  const keep = new Set<string>([A, B]);
  for (const p of paths) for (const s of p.steps) keep.add(s.node.id);
  const fragment: Fragment = {
    nodes: [...keep].map((id) => g.nodes.get(id)!).filter(Boolean),
    edges: [...g.edges.values()].filter((e) => keep.has(e.source) && keep.has(e.target) && (e.type === "RANKED_IN" || e.type === "CO_MENTIONED_WITH")),
  };
  annotate(fragment, tax, [from]);
  return { from, to, paths, sharedSources, fragment, tops: topFields(tax), treeDistance: tax.distance(from, to), trace, calls: api.usage().calls - before };
}
