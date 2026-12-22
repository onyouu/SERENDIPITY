import type { Atlas } from "../atlas/atlas";
import { bestRoute, routesFrom } from "../engine/walk";

export interface Ride {
  field: string;
  from: string;
  to: string;
}

const MAX_CHANGES = 6;

/** The best evidenced way from one station to another: ride a field, change at a name that is in both. */
export function findPath(atlas: Atlas, from: string, to: string): Ride[] | null {
  const [a, b] = [atlas.data.things[from], atlas.data.things[to]];
  const shared = Object.keys(a.in).filter((f) => b.in[f]).sort((x, y) => b.in[y][1] - b.in[x][1])[0];
  if (shared) return [{ field: shared, from, to }];
  let best: { rides: Ride[]; cost: number } | null = null;
  for (const start of Object.keys(a.in).slice(0, 4)) {
    const layers = routesFrom(atlas, start, { max: MAX_CHANGES, avoidHubs: 0.6, avoidVia: new Set([from, to]) });
    for (const end of Object.keys(b.in)) {
      const r = bestRoute(layers, end);
      if (!r || (best && r.cost >= best.cost)) continue;
      const rides: Ride[] = r.hops.map((h, i) => ({ field: h.from, from: i ? r.hops[i - 1].via : from, to: h.via }));
      rides.push({ field: end, from: r.hops[r.hops.length - 1].via, to });
      best = { rides, cost: r.cost };
    }
  }
  return best?.rides ?? null;
}
