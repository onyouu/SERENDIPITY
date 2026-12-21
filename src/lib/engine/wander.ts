import type { Api } from "../genrank/api";
import { GraphStore, nodeId } from "./graph";
import { diversity, geometricMean, hubFactor, serendipityScore } from "./score";
import { getTaxonomy } from "./seed";
import { annotate, topFields } from "./annotate";
import type { Taxonomy } from "./taxonomy";
import type { Discovery, Fragment, GNode, PathStep, TopField } from "./types";
import { josa } from "./josa";
import { personalizedPageRank, strongestPath } from "./walk";

export interface WanderOptions {
  seeds: string[];
  /** 0 familiar … 1 unexpected */
  wander: number;
  /** category keys the user has already discovered; their novelty is halved */
  seen?: string[];
  /** entity overviews to fetch on the first hop (default 4) */
  firstHop?: number;
  /** entity overviews to fetch on the second hop (default 2; 3 when wander >= 0.4) */
  secondHop?: number;
  limit?: number;
}

export interface WanderResult {
  seeds: GNode[];
  discoveries: Discovery[];
  fragment: Fragment;
  tops: TopField[];
  trace: string[];
  calls: number;
}

/**
 * Exploration ("Wander"):
 *  1. Read the seed field's co-mention graph (GET /categories/{key}/graph).
 *  2. Choose which entities to open. The dial changes the choice: familiar picks the most
 *     mentioned, unexpected picks well-evidenced but less central ones (hub-penalised).
 *  3. Open them (GET /entities/{id}/overview): every other field each is ranked in, and the
 *     entities it is named with. A second hop opens co-mentioned outsiders when wandering.
 *  4. Personalized PageRank from the seed over observed relations only.
 *  5. Score each reached field with the Serendipity score and pick a diverse set (no pivot
 *     or top-level field repeated more than the dial allows).
 */
export async function wander(api: Api, opts: WanderOptions): Promise<WanderResult> {
  const w = Math.min(1, Math.max(0, opts.wander));
  const tax = await getTaxonomy(api);
  const g = new GraphStore(tax);
  const trace: string[] = [];
  const before = api.usage().calls;
  const seeds = opts.seeds.filter((s) => tax.get(s)).slice(0, 2);
  if (!seeds.length) throw new Error("UNKNOWN_SEED");

  // 1. Seed graphs.
  const graphs = await Promise.all(seeds.map((s) => api.categoryGraph(s)));
  graphs.forEach((gr) => g.addCategoryGraph(gr));
  const seedIds = seeds.map((s) => nodeId("category", s));
  trace.push(`씨앗 분야 ${seeds.map((s) => tax.get(s)!.name).join(", ")}의 동시 언급 관계망을 읽었습니다 (${graphs.reduce((n, x) => n + x.nodes.length, 0)}개 대상, ${graphs.reduce((n, x) => n + x.edges.length, 0)}개 관계).`);

  // 2. Choose entities to open.
  const seedEntities = [...g.nodes.values()].filter((n) => n.kind === "entity");
  const maxM = Math.max(1, ...seedEntities.map((n) => n.mentions ?? 0));
  const firstHop = opts.firstHop ?? 4;
  const priority = (n: GNode) => {
    const m = (n.mentions ?? 0) / maxM; // popularity in the seed field
    const deg = g.degree(n.id, ["CO_MENTIONED_WITH"]);
    // familiar: mention share. unexpected: the evidenced middle of the field, hub-penalised.
    return Math.pow(m, 1 - w) * Math.pow(1.05 - m, 0.6 * w) * Math.pow(1 / (1 + Math.log(1 + deg)), w);
  };
  const toOpen = seedEntities
    .filter((n) => (n.mentions ?? 0) >= Math.max(1, 0.08 * maxM))
    .sort((a, b) => priority(b) - priority(a))
    .slice(0, firstHop);
  trace.push(`${w < 0.34 ? "익숙한" : w < 0.67 ? "균형" : "예상 밖"} 성향으로 ${josa(toOpen.map((n) => n.label).join(", "), "을/를")} 열었습니다.`);

  // 3. First hop.
  const settled = await Promise.allSettled(toOpen.map((n) => api.entityOverview(n.key)));
  settled.forEach((r) => r.status === "fulfilled" && g.addOverview(r.value));

  // Adaptive top-up: if the opened entities reach too few other fields, open the next ones (bounded).
  const reachedFields = () =>
    [...g.nodes.values()].filter((n) => n.kind === "category" && !seeds.includes(n.key) && !seeds.some((s) => tax.isAncestor(n.key, s))).length;
  const limit = opts.limit ?? 6;
  const maxFirstHop = firstHop + 3;
  let openedCount = toOpen.length;
  const rest = seedEntities
    .filter((n) => (n.mentions ?? 0) >= Math.max(1, 0.08 * maxM) && !toOpen.includes(n))
    .sort((a, b) => priority(b) - priority(a));
  const wantFields = limit + 2 + Math.round(4 * w);
  while (reachedFields() < wantFields && openedCount < maxFirstHop && rest.length) {
    const batch = rest.splice(0, 2);
    openedCount += batch.length;
    const r = await Promise.allSettled(batch.map((n) => api.entityOverview(n.key)));
    r.forEach((x) => x.status === "fulfilled" && g.addOverview(x.value));
    trace.push(`닿은 분야가 적어 ${josa(batch.map((n) => n.label).join(", "), "을/를")} 더 열었습니다.`);
  }

  // Second hop: co-mentioned entities from outside the seed field.
  const secondHop = opts.secondHop ?? (w >= 0.67 ? 5 : w >= 0.4 ? 3 : 2);
  if (secondHop > 0) {
    const inSeed = new Set(seedEntities.map((n) => n.id));
    const outsiders = new Map<string, number>();
    for (const opened of [...g.nodes.values()].filter((n) => n.kind === "entity" && n.expanded && inSeed.has(n.id))) {
      for (const e of g.edgesOf(opened.id)) {
        if (e.type !== "CO_MENTIONED_WITH") continue;
        const other = e.source === opened.id ? e.target : e.source;
        if (inSeed.has(other) || g.nodes.get(other)?.expanded) continue;
        outsiders.set(other, Math.max(outsiders.get(other) ?? 0, e.weight));
      }
    }
    const picks = [...outsiders.entries()]
      .map(([id, wt]) => [id, wt * Math.pow(hubFactor(g.degree(id), 1), w)] as const)
      .sort((a, b) => b[1] - a[1])
      .slice(0, secondHop)
      .map(([id]) => g.nodes.get(id)!);
    if (picks.length) {
      const s2 = await Promise.allSettled(picks.map((n) => api.entityOverview(n.key)));
      s2.forEach((r) => r.status === "fulfilled" && g.addOverview(r.value));
      trace.push(`두 번째 걸음: 씨앗 분야 밖에서 함께 언급된 ${josa(picks.map((n) => n.label).join(", "), "을/를")} 열었습니다.`);
    }
  }
  g.linkTaxonomy();

  // 4. PPR from the seed.
  const ppr = personalizedPageRank(g, seedIds, { hubCorrection: w });

  // 5. Score reached fields.
  const seen = new Set(opts.seen ?? []);
  const candidates = [...g.nodes.values()].filter(
    (n) => n.kind === "category" && !seeds.includes(n.key) && !seeds.some((s) => tax.isAncestor(n.key, s)),
  );
  const maxP = Math.max(1e-12, ...candidates.map((c) => ppr.get(c.id) ?? 0));
  const entityDegrees = [...g.nodes.values()].filter((n) => n.kind === "entity").map((n) => g.degree(n.id, ["CO_MENTIONED_WITH", "RANKED_IN"]));
  const minDeg = Math.min(...entityDegrees, 1);
  const minTargetDeg = Math.min(...candidates.map((c) => g.degree(c.id, ["RANKED_IN"])), 1);
  const scored: Discovery[] = [];
  for (const c of candidates) {
    const path = strongestPath(g, seedIds, c.id, { maxHops: 4 });
    if (!path) continue;
    const steps: PathStep[] = path.nodes.map((id, i) => ({ node: g.nodes.get(id)!, edge: i === 0 ? undefined : path.edges[i - 1] }));
    const pivots = steps.slice(1, -1).map((s) => s.node).filter((n) => n.kind === "entity");
    if (!pivots.length) continue;
    const novelty = Math.max(...seeds.map((s) => tax.novelty(s, c.key))) * (seen.has(c.key) ? 0.5 : 1);
    const tops = steps.map((s) => (s.node.kind === "category" ? tax.topOf(s.node.key) : pivotTop(s.node, tax)));
    const crossings = tops.slice(1).filter((t, i) => t && tops[i] && t !== tops[i]).length;
    const pivotMix = Math.max(...pivots.map((p) => diversity((p.categories ?? []).map((k) => tax.topOf(k)))));
    const bridge = 0.15 + 0.45 * Math.min(1, crossings / 2) + 0.4 * pivotMix;
    const evidence = geometricMean(path.edges.map((e) => e.weight));
    // Hub correction on the pivots and on the target field itself (fields every path runs into).
    const targetDeg = g.degree(c.id, ["RANKED_IN"]);
    const hub = Math.min(...pivots.map((p) => hubFactor(g.degree(p.id, ["CO_MENTIONED_WITH", "RANKED_IN"]), minDeg)), hubFactor(targetDeg, minTargetDeg));
    const score = serendipityScore({ relevance: (ppr.get(c.id) ?? 0) / maxP, novelty, bridge, evidence, hub }, w);
    scored.push({ target: c, path: steps, score, treeDistance: Math.max(...seeds.map((s) => tax.distance(s, c.key))), why: explain(steps, tax) });
  }

  // When wandering far, fields right next to the seed are only kept if nothing farther was reached.
  if (w >= 0.67) {
    const far = scored.filter((d) => d.score.novelty >= 0.4);
    if (far.length >= Math.min(limit, 4)) scored.splice(0, scored.length, ...far);
  }

  // Diverse selection: repeated pivots and top-level fields are discounted (stronger when wandering).
  const chosen: Discovery[] = [];
  const pool = [...scored];
  const pivotUse = new Map<string, number>();
  const topUse = new Map<string, number>();
  while (chosen.length < limit && pool.length) {
    let best = -1;
    let bestVal = -Infinity;
    pool.forEach((d, i) => {
      const pivot = d.path[1]?.node.id ?? "";
      const top = tax.topOf(d.target.key);
      const penalty = Math.pow(0.55, (pivotUse.get(pivot) ?? 0) * (0.5 + w)) * Math.pow(0.7, (topUse.get(top) ?? 0) * (0.3 + w));
      const v = d.score.total * penalty;
      if (v > bestVal) {
        bestVal = v;
        best = i;
      }
    });
    const d = pool.splice(best, 1)[0];
    chosen.push(d);
    const pivot = d.path[1]?.node.id ?? "";
    pivotUse.set(pivot, (pivotUse.get(pivot) ?? 0) + 1);
    const top = tax.topOf(d.target.key);
    topUse.set(top, (topUse.get(top) ?? 0) + 1);
  }
  trace.push(`도달한 분야 ${candidates.length}곳 중 근거 경로가 있는 ${scored.length}곳을 점수화해 ${chosen.length}곳을 골랐습니다.`);

  return {
    seeds: seedIds.map((id) => g.nodes.get(id)!),
    discoveries: chosen,
    fragment: annotate(pruneFragment(g, seedIds, chosen), tax, seeds),
    tops: topFields(tax),
    trace,
    calls: api.usage().calls - before,
  };
}

function pivotTop(n: GNode, tax: Taxonomy): string | undefined {
  const tops = (n.categories ?? []).map((k) => tax.topOf(k));
  return tops[0];
}

export function explain(steps: PathStep[], tax: Taxonomy): string {
  const parts: string[] = [];
  for (let i = 1; i < steps.length; i++) {
    const e = steps[i].edge!;
    const a = steps[i - 1].node.label;
    const b = steps[i].node.label;
    if (e.type === "RANKED_IN") {
      const ent = steps[i].node.kind === "entity" ? b : a;
      const cat = steps[i].node.kind === "category" ? b : a;
      const m = e.evidence.mentions ?? e.evidence.answers;
      parts.push(`${josa(ent, "은/는")} '${cat}' 분야 AI 답변에 ${m ?? "?"}회 등장${e.evidence.rank ? ` (순위 ${e.evidence.rank}${e.evidence.total ? `/${e.evidence.total}` : ""})` : ""}`);
    } else if (e.type === "CO_MENTIONED_WITH") {
      parts.push(`${josa(a, "과/와")} ${josa(b, "은/는")} 같은 AI 답변 ${e.evidence.answers}건에서 함께 언급${e.evidence.surfaces ? ` (AI 서비스 ${e.evidence.surfaces}곳)` : ""}`);
    }
  }
  const first = steps[0].node;
  const last = steps[steps.length - 1].node;
  if (first.kind === "category" && last.kind === "category") {
    parts.push(`분류 체계에서 두 분야는 ${tax.distance(first.key, last.key)}단계 떨어져 있습니다`);
  }
  return parts.join(" · ");
}

/** Keep the drawing readable: seeds, every node on a chosen path, and their direct context. */
function pruneFragment(g: GraphStore, seedIds: string[], chosen: Discovery[]): Fragment {
  const keep = new Set<string>(seedIds);
  for (const d of chosen) for (const s of d.path) keep.add(s.node.id);
  // a few strongest seed-field entities for context
  const ctx = [...g.edges.values()]
    .filter((e) => e.type === "RANKED_IN" && seedIds.includes(e.target))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 10);
  for (const e of ctx) keep.add(e.source);
  const edges = [...g.edges.values()].filter((e) => keep.has(e.source) && keep.has(e.target) && e.type !== "CITED_FOR" && e.type !== "ASKED_IN");
  return { nodes: [...keep].map((id) => g.nodes.get(id)!).filter(Boolean), edges };
}
