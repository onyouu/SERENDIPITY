import type { Api } from "../genrank/api";
import { coMentionWeight, sat } from "./graph";
import { getTaxonomy } from "./seed";
import type { GEdge, GNode, PathStep } from "./types";

/**
 * Re-derives every edge of a path from the API before an idea card is made or a shared
 * link is opened, so a card can never show a relation that GenRank.com did not observe.
 * Path format: ["category:<key>", "entity:<id>", ..., "category:<key>"].
 */
export async function verifyPath(api: Api, ids: string[]): Promise<{ steps: PathStep[]; treeDistance: number }> {
  if (ids.length < 3 || ids.length > 8) throw new Error("PATH_LENGTH");
  const tax = await getTaxonomy(api);
  const parsed = ids.map((id) => {
    const m = /^(category|entity):(.{1,120})$/.exec(id);
    if (!m) throw new Error("PATH_FORMAT");
    return { kind: m[1] as "category" | "entity", key: m[2] };
  });
  if (parsed[0].kind !== "category" || parsed[parsed.length - 1].kind !== "category") throw new Error("PATH_ENDS_MUST_BE_FIELDS");

  const labels = new Map<string, string>();
  const nodeOf = (p: { kind: "category" | "entity"; key: string }): GNode => ({
    id: `${p.kind}:${p.key}`,
    kind: p.kind,
    key: p.key,
    label: p.kind === "category" ? tax.get(p.key)?.name ?? p.key : labels.get(p.key) ?? p.key,
  });

  const edges: GEdge[] = [];
  for (let i = 1; i < parsed.length; i++) {
    const a = parsed[i - 1];
    const b = parsed[i];
    if (a.kind === "category" && b.kind === "category") throw new Error("PATH_UNOBSERVED");
    if (a.kind === "entity" && b.kind === "entity") {
      const o = await api.entityOverview(a.key);
      labels.set(a.key, o.entity.name);
      const cm = (o.co_mentions ?? []).find((c) => c.id === b.key);
      let found = cm ? { answers: cm.answers, questions: cm.questions, surfaces: cm.surfaces, name: cm.name, endpoint: `/entities/${a.key}/overview` } : null;
      if (!found) {
        const o2 = await api.entityOverview(b.key);
        const back = (o2.co_mentions ?? []).find((c) => c.id === a.key);
        if (back) found = { answers: back.answers, questions: back.questions, surfaces: back.surfaces, name: o2.entity.name, endpoint: `/entities/${b.key}/overview` };
        labels.set(b.key, o2.entity.name);
      } else labels.set(b.key, cm!.name);
      if (!found) throw new Error("PATH_UNOBSERVED");
      edges.push({
        id: `CO_MENTIONED_WITH:${a.key}->${b.key}`,
        type: "CO_MENTIONED_WITH",
        source: `entity:${a.key}`,
        target: `entity:${b.key}`,
        weight: coMentionWeight(found.answers, found.surfaces),
        evidence: { endpoint: found.endpoint, window: "최근 4주", answers: found.answers, questions: found.questions ?? undefined, surfaces: found.surfaces ?? undefined, observed: true },
      });
      continue;
    }
    const ent = a.kind === "entity" ? a : b;
    const cat = a.kind === "category" ? a : b;
    const o = await api.entityOverview(ent.key);
    labels.set(ent.key, o.entity.name);
    const c = (o.categories ?? []).find((x) => x.key === cat.key);
    if (c) {
      edges.push({
        id: `RANKED_IN:${ent.key}->${cat.key}`,
        type: "RANKED_IN",
        source: `entity:${ent.key}`,
        target: `category:${cat.key}`,
        weight: sat(c.mentions_4w, 12),
        evidence: { endpoint: `/entities/${ent.key}/overview`, mentions: c.mentions_4w ?? undefined, questions: c.questions ?? undefined, rank: c.rank ?? undefined, total: c.total ?? undefined, observed: true },
      });
      continue;
    }
    const g = await api.categoryGraph(cat.key);
    const n = g.nodes.find((x) => x.id === ent.key);
    if (!n) throw new Error("PATH_UNOBSERVED");
    edges.push({
      id: `RANKED_IN:${ent.key}->${cat.key}`,
      type: "RANKED_IN",
      source: `entity:${ent.key}`,
      target: `category:${cat.key}`,
      weight: 0.5,
      evidence: { endpoint: `/categories/${cat.key}/graph`, answers: n.answers ?? undefined, rank: n.rank ?? undefined, observed: true },
    });
  }
  const steps: PathStep[] = parsed.map((p, i) => ({ node: nodeOf(p), edge: i === 0 ? undefined : edges[i - 1] }));
  return { steps, treeDistance: tax.distance(parsed[0].key, parsed[parsed.length - 1].key) };
}
