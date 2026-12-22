import type { Atlas, Crossing } from "../atlas/atlas";
import type { AtlasThing } from "../atlas/types";
import { hubFactor } from "./score";

/** Saturating transform: counts → (0, 1). k is the count that reaches about 63%. */
export const sat = (n: number, k: number) => 1 - Math.exp(-Math.max(0, n) / k);

/** How firmly a thing stands in a field: many answers and a high rank. (0, 1] */
export function footing(rank: number, answers: number): number {
  return Math.max(1e-3, sat(answers, 8) * (1 - (0.5 * Math.min(99, rank - 1)) / 100));
}

/** 1 for a thing ranked in exactly two fields, falling for platforms ranked nearly everywhere. */
export const hubOf = (t: AtlasThing) => hubFactor(Object.keys(t.in).length - 2, 0);

/** 1 for two fields tied by a single name, falling as they share more. */
export const rarity = (atlas: Atlas, a: string, b: string, strength = 1) => Math.pow(Math.max(1, atlas.shared(a, b)), -0.5 * strength);

export interface Hop {
  from: string;
  via: string;
  to: string;
}
export interface Route {
  hops: Hop[];
  cost: number;
}

export interface RouteOptions {
  /** most crossings a route may take */
  max: number;
  /** 0 ignores how widely a thing is ranked, 1 avoids platforms */
  avoidHubs: number;
  /** the first crossing has to use one of these things */
  firstVia?: Set<string>;
  avoidVia?: Set<string>;
}

/**
 * Best route from one field to every other field for each number of crossings.
 * A crossing goes field → thing → field where the thing is ranked in both. Cost is −ln of the
 * footing on both sides, so the cheapest route is the best evidenced one, not the shortest.
 * A route never visits a field twice and never uses a thing twice.
 */
export function routesFrom(atlas: Atlas, start: string, o: RouteOptions): Array<Map<string, Route>> {
  const layers: Array<Map<string, Route>> = [new Map([[start, { hops: [], cost: 0 }]])];
  for (let n = 1; n <= o.max; n++) {
    const next = new Map<string, Route>();
    for (const [field, route] of layers[n - 1]) {
      const been = new Set([start, ...route.hops.map((h) => h.to)]);
      const used = new Set(route.hops.map((h) => h.via));
      for (const { id, thing } of atlas.crossings(field)) {
        if (used.has(id) || o.avoidVia?.has(id) || (n === 1 && o.firstVia && !o.firstVia.has(id))) continue;
        const here = footing(...thing.in[field]);
        const hub = Math.pow(hubOf(thing), 0.5 + o.avoidHubs);
        for (const [to, place] of Object.entries(thing.in)) {
          if (been.has(to)) continue;
          // A step into a sibling field (K-pop → pop) is allowed but costs more than one into another area.
          // So does the busiest transfer: with avoidHubs, a tie that few names make is preferred.
          const reach = (0.6 + 0.4 * atlas.tax.novelty(field, to)) * rarity(atlas, field, to, o.avoidHubs);
          const cost = route.cost - Math.log(Math.sqrt(here * footing(...place)) * hub * reach);
          const known = next.get(to);
          if (!known || cost < known.cost) next.set(to, { hops: [...route.hops, { from: field, via: id, to }], cost });
        }
      }
    }
    layers.push(next);
  }
  return layers;
}

/** Cheapest route to one field over all allowed lengths. */
export function bestRoute(layers: Array<Map<string, Route>>, to: string, min = 1): Route | null {
  let best: Route | null = null;
  for (let n = min; n < layers.length; n++) {
    const r = layers[n].get(to);
    if (r && (!best || r.cost < best.cost)) best = r;
  }
  return best;
}

/**
 * Personalized PageRank: the chance that a walker who keeps returning to the start is found in
 * each field. hubCorrection divides by the square root of the number of links (0 = off, 1 = full).
 */
export function personalizedPageRank(atlas: Atlas, start: string, hubCorrection: number, damping = 0.85, iterations = 40): Map<string, number> {
  const fields = atlas.fieldKeys();
  const things = new Map<string, AtlasThing>();
  for (const f of fields) for (const c of atlas.crossings(f)) things.set(c.id, c.thing);
  let p = new Map<string, number>([[start, 1]]);
  const outOf = new Map<string, { list: Crossing[]; sum: number }>();
  for (const f of fields) {
    const list = atlas.crossings(f);
    outOf.set(f, { list, sum: list.reduce((n, c) => n + footing(...c.thing.in[f]), 0) });
  }
  for (let i = 0; i < iterations; i++) {
    const onThings = new Map<string, number>();
    let back = 0;
    for (const [f, mass] of p) {
      const out = outOf.get(f);
      if (!out?.sum) {
        back += mass;
        continue;
      }
      for (const c of out.list) onThings.set(c.id, (onThings.get(c.id) ?? 0) + (mass * footing(...c.thing.in[f])) / out.sum);
    }
    const next = new Map<string, number>([[start, 1 - damping + damping * back]]);
    for (const [id, mass] of onThings) {
      const places = Object.entries(things.get(id)!.in);
      const sum = places.reduce((n, [, x]) => n + footing(...x), 0);
      for (const [f, x] of places) next.set(f, (next.get(f) ?? 0) + (damping * mass * footing(...x)) / sum);
    }
    p = next;
  }
  for (const [f, mass] of p) p.set(f, mass / Math.pow(Math.max(1, outOf.get(f)?.list.length ?? 1), 0.5 * hubCorrection));
  return p;
}
