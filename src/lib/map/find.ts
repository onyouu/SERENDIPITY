import type { Atlas } from "../atlas/atlas";
import { matchSeed } from "../engine/seed";
import { similarity } from "../engine/text";
import type { Api } from "../genrank/api";
import type { FieldTag } from "./types";
import { fieldTag, stationAt } from "./views";

export interface Found {
  stations: Array<{ name: string; at: string; slug: string; fields: FieldTag[] }>;
  lines: FieldTag[];
  /** nothing has this name; what is shown only resembles it */
  near: boolean;
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** A search box is a way onto the map, so it always answers with places on it. */
export function findOnMap(atlas: Atlas, text: string): Found {
  const q = squash(text);
  if (!q) return { stations: [], lines: [], near: false };
  const scored = Object.values(atlas.data.things).flatMap((t) => {
    const n = squash(t.name);
    const s = n === q ? 4 : n.startsWith(q) ? 3 : n.includes(q) ? 2 : q.length > 2 && n.length > 1 && q.includes(n) ? 1.5 : 0;
    const known = Object.keys(t.in).length;
    return s ? [{ t, s: s + Math.min(0.9, known * 0.1) }] : [];
  });
  const lines = matchSeed(atlas, text, 4).map((c) => fieldTag(atlas, c.key));
  const near = !scored.length && !lines.length;
  if (near) {
    for (const t of Object.values(atlas.data.things)) {
      const s = similarity(q, squash(t.name));
      if (s >= 0.34) scored.push({ t, s });
    }
  }
  const stations = scored
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map(({ t }) => ({ name: t.name, slug: t.slug, at: stationAt(t.slug), fields: fieldsOf(atlas, t.in) }));
  return { stations, lines, near: near && stations.length > 0 };
}

const fieldsOf = (atlas: Atlas, places: Record<string, [number, number]>) =>
  Object.keys(places).sort((a, b) => places[b][1] - places[a][1]).slice(0, 2).map((f) => fieldTag(atlas, f));

/** For a name that is not on the map: the lines GenRank.com says it belongs to. One call. */
export async function askGenRank(atlas: Atlas, api: Api, text: string): Promise<Found> {
  const { entities } = await api.searchEntities(text);
  const lines = new Map<string, FieldTag>();
  const stations: Found["stations"] = [];
  for (const e of entities) {
    // Matches by meaning can be anything; only names that look or sound like the query count.
    if ((e.match?.score ?? 0) < 0.5 || e.match?.kind === "semantic") continue;
    const t = atlas.thing(e.id);
    if (t) stations.push({ name: t.name, slug: t.slug, at: stationAt(t.slug), fields: fieldsOf(atlas, t.in) });
    for (const c of e.categories ?? []) if (atlas.isField(c.key)) lines.set(c.key, fieldTag(atlas, c.key));
  }
  return { stations: stations.slice(0, 6), lines: [...lines.values()].slice(0, 4), near: true };
}
