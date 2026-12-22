import type { CategoriesResponse, CategoryGraphResponse, ModelsResponse } from "../genrank/schemas";
import type { AtlasData, AtlasField, NearRow } from "./types";

export const TOP_ROWS = 10;
export const NEAR_ROWS = 3;
/** One answer naming a thing once is enough to be ranked; two separate answers are the least we call a place in a field. */
export const MIN_ANSWERS = 2;

/** Pure: GenRank responses in, atlas out. */
export function buildAtlas(input: {
  week: string;
  categories: CategoriesResponse;
  models: ModelsResponse;
  graphs: CategoryGraphResponse[];
  previous?: AtlasData | null;
}): AtlasData {
  const byKey = new Map(input.categories.categories.map((c) => [c.key, c]));
  const fields: Record<string, AtlasField> = {};
  const addField = (key: string) => {
    const c = byKey.get(key);
    if (!c || fields[key]) return;
    fields[key] = { ko: c.name_ko ?? c.name_en ?? key, parent: c.parent_key ?? null, level: c.level ?? 1 };
    if (c.parent_key) addField(c.parent_key);
  };

  const things: AtlasData["things"] = {};
  for (const g of input.graphs) {
    const key = g.category.key;
    const ranked = g.nodes.filter((n) => n.rank != null && n.slug).sort((a, b) => a.rank! - b.rank!);
    if (!ranked.length) continue; // nothing measured in the last four weeks
    addField(key);
    if (!fields[key]) continue;
    fields[key].top = ranked.slice(0, TOP_ROWS).map((n) => [n.id, n.slug!, n.name, n.rank!, n.answers ?? 0]);
    const node = new Map(g.nodes.map((n) => [n.id, n]));
    const near = new Map<string, NearRow[]>();
    for (const e of [...g.edges].sort((a, b) => b.answers - a.answers)) {
      for (const [me, other] of [[e.a, e.b], [e.b, e.a]]) {
        const o = node.get(other);
        const rows = near.get(me) ?? near.set(me, []).get(me)!;
        if (o?.slug && rows.length < NEAR_ROWS) rows.push([o.slug, o.name, e.answers]);
      }
    }
    for (const n of ranked) {
      // "(동명)" is GenRank's mark for different things that share one name: not one thing in two fields.
      if ((n.answers ?? 0) < MIN_ANSWERS || n.name.includes("동명")) continue;
      const t = (things[n.id] ??= { name: n.name, slug: n.slug!, in: {}, near: {} });
      t.in[key] = [n.rank!, n.answers!];
      t.near[key] = near.get(n.id) ?? [];
    }
  }
  for (const [id, t] of Object.entries(things)) if (Object.keys(t.in).length < 2) delete things[id];

  const prev = input.previous && input.previous.week !== input.week ? input.previous : null;
  const fresh: AtlasData["fresh"] = [];
  if (prev) {
    for (const [id, t] of Object.entries(things)) {
      // A field the previous atlas did not read cannot say what is new in it.
      for (const f of Object.keys(t.in)) if (prev.fields[f]?.top && !prev.things[id]?.in[f]) fresh.push([id, f]);
    }
  }
  const w = input.graphs.find((g) => g.nodes.length && g.window?.to_week)?.window;
  return {
    week: input.week,
    window: { from: w?.from_week ?? input.week, to: w?.to_week ?? input.week },
    previousWeek: prev?.week ?? null,
    models: input.models.models.map((m) => m.name),
    fields,
    things,
    fresh: prev ? fresh : (input.previous?.fresh ?? []),
  };
}
