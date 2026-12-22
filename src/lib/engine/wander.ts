import type { Atlas } from "../atlas/atlas";
import { fieldNode, pathOf, stepsOf, tryouts } from "./present";
import { geometricMean, serendipityScore } from "./score";
import type { Discovery, GNode } from "./types";
import { bestRoute, footing, hubOf, personalizedPageRank, routesFrom, type Route } from "./walk";
import { EVERYWHERE, worthATry } from "./worth";

export interface WanderOptions {
  seed: string;
  /** most changes of line: 1 stays near, 3 goes far */
  changes: Changes;
  /** a thing the path has to start with */
  via?: string;
  /** fields already shown; left out as long as others remain */
  seen?: string[];
  limit?: number;
}

export interface WanderResult {
  seed: GNode;
  discoveries: Discovery[];
  /** fields within reach with this many changes */
  reachable: number;
}

export type Changes = 1 | 2 | 3;

/** Walks the weekly atlas from one field. No API call: the same week and the same input give the same answer. */
export function wander(atlas: Atlas, o: WanderOptions): WanderResult {
  const shops = new Set(Object.entries(atlas.data.things).filter(([id, t]) => id !== o.via && Object.keys(t.in).length >= EVERYWHERE).map(([id]) => id));
  const strict = walkFrom(atlas, o, shops);
  // Some fields have no other way out, or none to anything enjoyable.
  return strict.discoveries.length >= 3 && worthATry(strict.discoveries[0].target.key) ? strict : walkFrom(atlas, o, new Set());
}

function walkFrom(atlas: Atlas, o: WanderOptions, avoidVia: Set<string>): WanderResult {
  if (!atlas.isField(o.seed)) throw new Error("UNKNOWN_SEED");
  // The number of changes also sets how the walk is weighed: 0 relevance and evidence only, 1 distance first.
  const w = (o.changes - 1) / 2;
  const limit = o.limit ?? 6;
  const firstVia = o.via && atlas.thing(o.via)?.in[o.seed] ? new Set([o.via]) : undefined;
  const layers = routesFrom(atlas, o.seed, { max: o.changes, avoidHubs: w, firstVia, avoidVia });
  const ppr = personalizedPageRank(atlas, o.seed, w);

  const targets = new Set(layers.slice(1).flatMap((l) => [...l.keys()]));
  const maxP = Math.max(1e-12, ...[...targets].map((t) => ppr.get(t) ?? 0));
  let scored = [...targets].flatMap((t) => {
    const route = bestRoute(layers, t, o.changes === 3 ? 2 : 1);
    return route ? [{ t, route, score: score(atlas, o.seed, t, route, (ppr.get(t) ?? 0) / maxP, w) }] : [];
  });
  const reachable = scored.length;

  const treats = scored.filter((d) => worthATry(d.t));
  if (treats.length >= 3) scored = treats;
  const unseen = scored.filter((d) => !o.seen?.includes(d.t));
  if (unseen.length >= Math.min(3, limit)) scored = unseen;
  if (o.changes === 3) {
    // Far means another area that cannot be reached with a single change.
    const far = scored.filter((d) => atlas.tax.topOf(d.t) !== atlas.tax.topOf(o.seed) && atlas.shared(o.seed, d.t) === 0);
    if (far.length >= 3 && (far.some((d) => worthATry(d.t)) || !treats.length)) scored = far;
  }

  // Pick one at a time; a bridge or an area that was already used counts for less.
  const chosen: typeof scored = [];
  const uses = new Map<string, number>();
  const used = (k: string) => uses.get(k) ?? 0;
  while (chosen.length < limit && scored.length) {
    const value = (d: (typeof scored)[number]) => {
      const bridges = Math.max(...d.route.hops.map((h) => used(h.via)));
      return (worthATry(d.t) ? 1 : 0.01) * d.score.total * Math.pow(0.5, bridges) * Math.pow(0.6, used(atlas.data.fields[d.t].parent ?? d.t)) * Math.pow(0.8, used(atlas.tax.topOf(d.t)));
    };
    const best = scored.reduce((a, b) => (value(b) > value(a) ? b : a));
    scored = scored.filter((d) => d !== best);
    chosen.push(best);
    for (const k of new Set([...best.route.hops.map((h) => h.via), atlas.data.fields[best.t].parent ?? best.t, atlas.tax.topOf(best.t)])) uses.set(k, used(k) + 1);
  }

  return {
    seed: fieldNode(atlas, o.seed),
    discoveries: chosen.map(({ t, route, score }) => ({
      target: fieldNode(atlas, t),
      path: pathOf(route.hops),
      steps: stepsOf(atlas, route.hops),
      score,
      tryouts: tryouts(atlas, t, route.hops[route.hops.length - 1].via),
    })),
    reachable,
  };
}

function score(atlas: Atlas, seed: string, target: string, route: Route, relevance: number, w: number) {
  const places = route.hops.flatMap((h) => {
    const t = atlas.thing(h.via)!;
    return [footing(...t.in[h.from]), footing(...t.in[h.to])];
  });
  const areas = [seed, ...route.hops.map((h) => h.to)].map((f) => atlas.tax.topOf(f));
  const changes = areas.slice(1).filter((a, i) => a !== areas[i]).length;
  return serendipityScore(
    {
      relevance,
      novelty: atlas.tax.novelty(seed, target),
      bridge: 0.3 + 0.7 * (changes / route.hops.length),
      evidence: geometricMean(places),
      hub: Math.min(...route.hops.map((h) => hubOf(atlas.thing(h.via)!))),
    },
    w,
  );
}
