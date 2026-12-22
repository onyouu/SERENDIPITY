import type { Atlas } from "../atlas/atlas";
import { pathOf, stepsOf, tryouts } from "./present";
import type { Discovery } from "./types";
import { bestRoute, routesFrom, type Hop } from "./walk";

export type BridgePath = Pick<Discovery, "path" | "steps" | "tryouts">;

const MAX_CROSSINGS = 6;

/** Up to three routes between two chosen fields, each leaving through a different thing. */
export function findBridge(atlas: Atlas, from: string, to: string): BridgePath[] {
  if (!atlas.isField(from) || !atlas.isField(to) || from === to) throw new Error("UNKNOWN_SEED");
  const routes: Hop[][] = [];
  const avoidVia = new Set<string>();
  while (routes.length < 3) {
    const r = bestRoute(routesFrom(atlas, from, { max: MAX_CROSSINGS, avoidHubs: 0.5, avoidVia }), to);
    if (!r) break;
    routes.push(r.hops);
    avoidVia.add(r.hops[0].via);
  }
  return routes.map((hops) => ({ path: pathOf(hops), steps: stepsOf(atlas, hops), tryouts: tryouts(atlas, to, hops[hops.length - 1].via) }));
}
