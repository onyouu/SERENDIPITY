/**
 * Compares the three dial settings with a plain baseline on the committed atlas. No API call.
 *
 *   npm run eval
 */
import { Atlas } from "../src/lib/atlas/atlas";
import type { AtlasData } from "../src/lib/atlas/types";
import { wander, type Changes } from "../src/lib/engine/wander";
import raw from "../data/atlas.json";

const atlas = new Atlas(raw as unknown as AtlasData);
const LIMIT = 5;
const starts = atlas.fieldKeys().filter((k) => atlas.crossings(k).length > 0);

/** Baseline: the fields that share the most names with the start, as a "related" list would show. */
function mostShared(seed: string): string[] {
  return atlas
    .fieldKeys()
    .filter((k) => k !== seed && atlas.shared(seed, k) > 0)
    .sort((a, b) => atlas.shared(seed, b) - atlas.shared(seed, a))
    .slice(0, LIMIT);
}

const settings: Array<[string, (seed: string) => string[]]> = [
  ["겹치는 이름이 많은 순", mostShared],
  ...([1, 2, 3] as Changes[]).map((changes): [string, (seed: string) => string[]] => [["조금 (1번 건너기)", "꽤 (2번까지)", "아주 (3번까지)"][changes - 1], (seed) => wander(atlas, { seed, changes, limit: LIMIT }).discoveries.map((d) => d.target.key)]),
];

const pct = (x: number) => `${Math.round(x * 100)}%`;
console.log(`${atlas.week} 주, 징검다리가 있는 분야 ${starts.length}개에서 각각 최대 ${LIMIT}곳\n`);
console.log("| 방법 | 결과가 나온 출발 분야 | 다른 큰 분야 | 직접 겹치는 이름이 없는 곳 | 평균 거리(0~1) | 추천된 분야 종류 |\n|---|---:|---:|---:|---:|---:|");
for (const [name, run] of settings) {
  const results = starts.map((s) => [s, run(s)] as const);
  const pairs = results.flatMap(([s, list]) => list.map((t) => [s, t] as const));
  const share = (f: (s: string, t: string) => boolean) => pairs.filter(([s, t]) => f(s, t)).length / pairs.length;
  const distance = pairs.reduce((n, [s, t]) => n + atlas.tax.novelty(s, t), 0) / pairs.length;
  console.log(`| ${name} | ${pct(results.filter(([, l]) => l.length).length / starts.length)} | ${pct(share((s, t) => atlas.tax.topOf(s) !== atlas.tax.topOf(t)))} | ${pct(share((s, t) => atlas.shared(s, t) === 0))} | ${distance.toFixed(2)} | ${new Set(pairs.map(([, t]) => t)).size} |`);
}
