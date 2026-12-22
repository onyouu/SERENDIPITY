import type { Atlas } from "../atlas/atlas";
import type { Api } from "../genrank/api";
import { josa } from "./josa";
import type { SeedCandidate } from "./types";

/** Names below the top of the rankings are not in the atlas; GenRank's search knows which fields they belong to. One call. */
export async function searchLive(atlas: Atlas, api: Api, text: string): Promise<SeedCandidate[]> {
  const { entities } = await api.searchEntities(text);
  const out = new Map<string, SeedCandidate>();
  for (const e of entities) {
    // Meaning matches can be anything; only names that look or sound like the query count.
    if ((e.match?.score ?? 0) < 0.5 || e.match?.kind === "semantic") continue;
    // Found by an alias (BTS → 방탄소년단): if it is a station, the route starts with it.
    const via = atlas.thing(e.id) ? e.id : undefined;
    for (const c of e.categories ?? []) {
      if (!atlas.isField(c.key) || out.has(c.key)) continue;
      out.set(c.key, { key: c.key, via: via && atlas.thing(via)!.in[c.key] ? via : undefined, label: atlas.fieldName(c.key), score: e.match?.score ?? 0, reason: `${josa(e.name, "이/가")} 순위에 있는 분야`, exits: atlas.crossings(c.key).length });
    }
  }
  return [...out.values()].sort((a, b) => Number(!!b.via) - Number(!!a.via) || Number(b.exits > 0) - Number(a.exits > 0) || b.score - a.score).slice(0, 6);
}
