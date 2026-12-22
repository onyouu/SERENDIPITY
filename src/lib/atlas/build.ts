import type { CategoriesResponse, CategoryGraphResponse, ModelsResponse } from "../genrank/schemas";
import type { AtlasData, AtlasField, NearRow } from "./types";

export const TOP_ROWS = 10;
export const NEAR_ROWS = 4;
/** One answer naming a thing once is enough to be ranked; two separate answers are the least we call a place in a field. */
export const MIN_ANSWERS = 2;

type Node = CategoryGraphResponse["nodes"][number];

/** Pure: GenRank responses in, atlas out. */
export function buildAtlas(input: {
  week: string;
  categories: CategoriesResponse;
  models: ModelsResponse;
  graphs: CategoryGraphResponse[];
  /** ids to keep even when they are in one field only */
  keep?: Record<string, unknown>;
}): AtlasData {
  const byKey = new Map(input.categories.categories.map((c) => [c.key, c]));
  const fields: Record<string, AtlasField> = {};
  const addField = (key: string) => {
    const c = byKey.get(key);
    if (!c || fields[key]) return;
    fields[key] = { ko: c.name_ko ?? c.name_en ?? key, parent: c.parent_key ?? null, level: c.level ?? 1 };
    if (c.parent_key) addField(c.parent_key);
  };

  // The tree is GenRank.com's own: every category it asks about in Korean, read ahead or not.
  for (const c of input.categories.categories) if (c.questions) addField(c.key);

  const things: AtlasData["things"] = {};
  const read: Array<{ key: string; ranked: Node[]; graph: CategoryGraphResponse }> = [];
  for (const graph of input.graphs) {
    const key = graph.category.key;
    // "(동명)" is GenRank's mark for different things that share one name: not one thing in two fields.
    const ranked = graph.nodes.filter((n) => n.rank != null && n.slug && !n.name.includes("동명")).sort((a, b) => a.rank! - b.rank!);
    if (!ranked.length) continue; // nothing measured in the last four weeks
    addField(key);
    if (!fields[key]) continue;
    fields[key].top = ranked.slice(0, TOP_ROWS).map((n) => n.id);
    read.push({ key, ranked, graph });
    for (const n of ranked) {
      if ((n.answers ?? 0) < MIN_ANSWERS) continue;
      (things[n.id] ??= { name: n.name, slug: n.slug!, in: {}, near: {} }).in[key] = [n.rank!, n.answers!];
    }
  }
  // Kept: things that join fields, and the best known things of each field. The rest of the index stays out.
  const known = new Set([...Object.values(fields).flatMap((f) => f.top ?? []), ...Object.keys(input.keep ?? {})]);
  for (const [id, t] of Object.entries(things)) if (Object.keys(t.in).length < 2 && !known.has(id)) delete things[id];
  for (const f of Object.values(fields)) if (f.top) f.top = f.top.filter((id) => things[id]);

  for (const { key, graph } of read) {
    const node = new Map(graph.nodes.map((n) => [n.id, n]));
    const near = new Map<string, Array<{ row: NearRow; weight: number }>>();
    for (const e of graph.edges) {
      const [a, b] = [node.get(e.a), node.get(e.b)];
      if (!a || !b || a.name.includes("동명") || b.name.includes("동명")) continue;
      // Raw counts would put the most famous thing beside everything; the cosine asks who really comes in pairs.
      const weight = e.answers / Math.sqrt(Math.max(1, a.answers ?? 1) * Math.max(1, b.answers ?? 1));
      for (const [me, other] of [[a, b], [b, a]]) {
        if (!things[me.id] || !other.slug) continue;
        (near.get(me.id) ?? near.set(me.id, []).get(me.id)!).push({ row: [other.slug, other.name, e.answers], weight: weight * (things[other.id] ? 1.5 : 1) });
      }
    }
    for (const [id, list] of near) if (things[id].in[key]) things[id].near[key] = list.sort((x, y) => y.weight - x.weight).slice(0, NEAR_ROWS).map((x) => x.row);
  }

  const w = input.graphs.find((g) => g.nodes.length && g.window?.to_week)?.window;
  return {
    week: input.week,
    window: { from: w?.from_week ?? input.week, to: w?.to_week ?? input.week },
    models: input.models.models.map((m) => m.name),
    fields,
    things,
  };
}
