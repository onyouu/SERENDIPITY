import type { Atlas } from "../atlas/atlas";
import { stepsOf } from "./present";
import type { Step } from "./types";
import { wander } from "./wander";
import type { BridgePath } from "./bridge";
import { footing, hubOf, rarity } from "./walk";

/** Things that stand firmly in two areas few other names connect: the least expected transfers of the week. */
export function oddTransfers(atlas: Atlas, limit: number): Step[] {
  const all = Object.entries(atlas.data.things).flatMap(([id, t]) => {
    const places = Object.entries(t.in);
    let best: { from: string; to: string; value: number } | null = null;
    for (const [i, [a, x]] of places.entries()) {
      for (const [b, y] of places.slice(i + 1)) {
        if (atlas.tax.topOf(a) === atlas.tax.topOf(b)) continue;
        if (Math.min(x[1], y[1]) < 4) continue;
        const value = footing(...x) * footing(...y) * hubOf(t) * rarity(atlas, a, b, 2);
        if (!best || value > best.value) best = x[0] <= y[0] ? { from: a, to: b, value } : { from: b, to: a, value };
      }
    }
    return best ? [{ id, ...best }] : [];
  });
  const out: typeof all = [];
  const pairs = new Set<string>();
  const uses = new Map<string, number>();
  for (const x of all.sort((a, b) => b.value - a.value)) {
    const pair = [x.from, x.to].sort().join();
    // One per pair of fields and at most two per field, so one busy pair does not fill the list.
    if (pairs.has(pair) || (uses.get(x.from) ?? 0) > 1 || (uses.get(x.to) ?? 0) > 1) continue;
    pairs.add(pair);
    for (const f of [x.from, x.to]) uses.set(f, (uses.get(f) ?? 0) + 1);
    out.push(x);
    if (out.length === limit) break;
  }
  return out.flatMap((x) => stepsOf(atlas, [{ from: x.from, via: x.id, to: x.to }]));
}

/** Things that entered a second field's ranking this week. Empty until a second weekly edition exists. */
export function newTransfers(atlas: Atlas, limit: number) {
  const seen = new Set<string>();
  return atlas.data.fresh
    .flatMap(([id, field]) => {
      const thing = atlas.thing(id);
      const place = thing?.in[field];
      return thing && place && atlas.isField(field) ? [{ id, thing, field, rank: place[0], answers: place[1] }] : [];
    })
    .sort((a, b) => b.answers - a.answers || a.rank - b.rank)
    .filter((x) => !seen.has(x.id) && seen.add(x.id))
    .slice(0, limit);
}

const EVERYDAY = ["content-", "places-", "products-", "people-", "events-", "activities-"];

/** The same route for everyone on one day: a busy everyday field, walked with three changes. */
export function routeOfTheDay(atlas: Atlas, day: string): BridgePath | null {
  const starts = atlas.fieldKeys().filter((k) => EVERYDAY.some((p) => k.startsWith(p)) && atlas.crossings(k).length >= 6).sort();
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  // 7 shares no factor with most list lengths, so neighbours in the alphabet are not on neighbouring days.
  for (let i = 0; i < 12; i++) {
    const seed = starts[(n * 7 + i) % starts.length];
    const best = wander(atlas, { seed, changes: 3 }).discoveries.find((d) => d.steps.length >= 2 && d.tryouts.length === 3);
    if (best) return best;
  }
  return null;
}

/** Today in Korea, YYYY-MM-DD. */
export const today = (now = new Date()) => new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
