import type { Api } from "../genrank/api";
import { GraphStore, nodeId } from "./graph";
import { getTaxonomy } from "./seed";
import { annotate } from "./annotate";
import type { Fragment } from "./types";

/**
 * Click-to-expand. A field opens its co-mention graph (GET /categories/{key}/graph);
 * an entity opens its overview (GET /entities/{id}/overview): every field it is ranked in
 * and the entities it is named with. Progressive disclosure: only the strongest few return.
 */
export async function expandNode(api: Api, id: string, seeds: string[] = [], limit = 8): Promise<Fragment & { center: string }> {
  const tax = await getTaxonomy(api);
  const g = new GraphStore(tax);
  const m = /^(category|entity):(.{1,120})$/.exec(id);
  if (!m) throw new Error("NODE_FORMAT");
  const [, kind, key] = m;
  if (kind === "category") {
    if (!tax.get(key)) throw new Error("UNKNOWN_SEED");
    g.addCategoryGraph(await api.categoryGraph(key));
  } else {
    g.addOverview(await api.entityOverview(key));
  }
  g.linkTaxonomy();
  const center = kind === "category" ? nodeId("category", key) : nodeId("entity", key);
  const edges = g
    .edgesOf(center)
    .filter((e) => e.type === "RANKED_IN" || e.type === "CO_MENTIONED_WITH")
    .sort((a, b) => b.weight - a.weight);
  // keep the strongest fields and entities separately so neither crowds out the other
  const cats = edges.filter((e) => e.type === "RANKED_IN").slice(0, limit);
  const ents = edges.filter((e) => e.type === "CO_MENTIONED_WITH").slice(0, Math.ceil(limit / 2));
  const kept = [...cats, ...ents];
  const keep = new Set([center, ...kept.map((e) => (e.source === center ? e.target : e.source))]);
  return annotate({ center, nodes: [...keep].map((n) => g.nodes.get(n)!).filter(Boolean), edges: kept }, tax, seeds);
}
