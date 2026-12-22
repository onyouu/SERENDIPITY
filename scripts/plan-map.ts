/**
 * Draws the maps below the first level into data/plans.json. Runs after the atlas, needs no key.
 *   npm run plan
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Atlas } from "../src/lib/atlas/atlas";
import { pairKey, planNetwork, type Plan } from "../src/lib/map/plan";
import { joinsBetween } from "../src/lib/map/quality";

const atlas = new Atlas(JSON.parse(readFileSync("data/atlas.json", "utf8")));
const plans: Record<string, Plan> = {};
const visit = (key: string) => {
  const parts = atlas.parts(key);
  if (!parts.length) return;
  const pairs = parts
    .flatMap((a, i) => parts.slice(i + 1).map((b) => ({ a, b, best: joinsBetween(atlas, a, b)[0]?.quality ?? 0 })))
    .filter((p) => p.best > 0)
    .sort((x, y) => y.best - x.best);
  // A map that shows every pair is a net, not a map: the strongest ones, and the best one of every line.
  const wanted = new Map<string, number>();
  const has = new Set<string>();
  pairs.forEach(({ a, b, best }, i) => {
    if (i >= parts.length * 1.5 && has.has(a) && has.has(b)) return;
    has.add(a).add(b);
    wanted.set(pairKey(a, b), Math.min(1, 0.2 + best));
  });
  plans[key] = planNetwork(parts, wanted, { steps: parts.length > 12 ? 6000 : 9000 });
  console.log(`${key}: ${parts.length} lines, ${wanted.size} of ${pairs.length} pairs drawn`);
  parts.forEach(visit);
};
atlas.parts(null).forEach(visit);
writeFileSync("data/plans.json", JSON.stringify(plans));
