/**
 * Draws the maps below the first level into data/plans.json. Runs after the atlas, needs no key.
 *   npm run plan               # only groups whose lines changed
 *   npm run plan -- --force    # every group
 * Categories stay while the names in them change every week, so a line keeps its place and one can
 * find the way again. Only a group that gained or lost a line is drawn anew.
 * Every group is drawn on its own with a seeded generator, so the work is shared between processes.
 */
import { fork } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Atlas } from "../src/lib/atlas/atlas";
import { pairKey, planNetwork, type Plan } from "../src/lib/map/plan";
import { joinsBetween } from "../src/lib/map/quality";

const OUT = "data/plans.json";
const atlas = new Atlas(JSON.parse(readFileSync("data/atlas.json", "utf8")));

function draw(key: string): Plan {
  const parts = atlas.parts(key);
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
  console.log(`${key}: ${parts.length} lines, ${wanted.size} of ${pairs.length} pairs drawn`);
  return planNetwork(parts, wanted, { steps: parts.length > 12 ? 6000 : 9000 });
}

if (process.send) {
  process.on("message", (key: string) => process.send!([key, draw(key)]));
} else {
  const groups: string[] = [];
  const visit = (key: string) => {
    const parts = atlas.parts(key);
    if (parts.length) groups.push(key);
    parts.forEach(visit);
  };
  atlas.parts(null).forEach(visit);
  const plans: Record<string, Plan> = existsSync(OUT) && !process.argv.includes("--force") ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  const same = (key: string) => !!plans[key] && Object.keys(plans[key].lines).sort().join() === atlas.parts(key).sort().join();
  // The largest first: they take the longest.
  const queue = groups.filter((g) => !same(g)).sort((a, b) => atlas.parts(b).length - atlas.parts(a).length);
  for (let i = Math.min(availableParallelism(), queue.length); i > 0; i--) {
    const worker = fork(process.argv[1]);
    const next = () => (queue.length ? worker.send(queue.shift()!) : worker.disconnect());
    worker.on("message", ([key, plan]: [string, Plan]) => {
      plans[key] = plan;
      next();
    });
    worker.on("exit", (code) => code && process.exit(code));
    next();
  }
  process.on("exit", (code) => {
    if (!code) writeFileSync(OUT, JSON.stringify(Object.fromEntries(groups.map((g) => [g, plans[g]]))));
  });
}
