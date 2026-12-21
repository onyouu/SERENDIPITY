/**
 * Comparison experiment: keyword search vs. graph proximity vs. Serendipity.
 *
 *   npx tsx scripts/evaluate.ts            # sample data (no key)
 *   GENRANK_API_KEY=grk_... npx tsx scripts/evaluate.ts   # real GenRank.com data
 *
 * Writes docs/evaluation-<mode>.json and prints a Markdown table.
 * Automated metrics only; no user ratings are simulated.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { GenRankClient, httpTransport } from "../src/lib/genrank/client";
import { sampleTransport } from "../src/lib/genrank/mock";
import { createApi, type Api } from "../src/lib/genrank/api";
import { GraphStore, nodeId } from "../src/lib/engine/graph";
import { getTaxonomy, matchSeed } from "../src/lib/engine/seed";
import { keywords } from "../src/lib/engine/text";
import { personalizedPageRank, strongestPath } from "../src/lib/engine/walk";
import { wander } from "../src/lib/engine/wander";

const SEEDS = [
  "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어",
  "음악과 인공지능을 결합하고 싶어",
  "도서관에서 새로운 경험을 만들고 싶어",
  "생물의 진화와 소프트웨어를 연결하고 싶어",
  "새로운 형태의 여행 서비스를 만들고 싶어",
];
const K = 5;

const key = process.env.GENRANK_API_KEY?.trim();
const mode = key ? "live" : "sample";
const api: Api = createApi(
  key
    ? new GenRankClient({ transport: (p, q) => httpTransport(key, 0)(p, q), mode: "live", concurrency: 2 })
    : new GenRankClient({ transport: sampleTransport, mode: "sample" }),
);

interface Row {
  method: string;
  seedText: string;
  seed: string;
  targets: string[];
  paths: Array<string[] | null>;
  minAnswers: Array<number | null>;
}

async function keywordBaseline(seedText: string, seed: string): Promise<string[]> {
  const out: string[] = [];
  for (const k of keywords(seedText).filter((x) => x.weight === 1)) {
    if (k.term.length < 2) continue;
    const r = await api.searchCategories(k.term).catch(() => null);
    for (const c of r?.categories ?? []) if (c.key !== seed && !out.includes(c.key) && (c.level ?? 1) > 1) out.push(c.key);
    if (out.length >= K) break;
  }
  return out.slice(0, K);
}

async function proximityBaseline(seed: string): Promise<string[]> {
  const tax = await getTaxonomy(api);
  const g = new GraphStore(tax);
  const gr = await api.categoryGraph(seed);
  g.addCategoryGraph(gr);
  const top = [...gr.nodes].sort((a, b) => (b.answers ?? 0) - (a.answers ?? 0)).slice(0, 4);
  for (const n of top) g.addOverview(await api.entityOverview(n.id));
  const ppr = personalizedPageRank(g, [nodeId("category", seed)]);
  return [...g.nodes.values()]
    .filter((n) => n.kind === "category" && n.key !== seed && !tax.isAncestor(n.key, seed))
    .sort((a, b) => (ppr.get(b.id) ?? 0) - (ppr.get(a.id) ?? 0))
    .slice(0, K)
    .map((n) => n.key);
}

(async () => {
  const tax = await getTaxonomy(api);
  const rows: Row[] = [];
  // Reference graph for path validity: the union of everything any method opened for a seed.
  for (const text of SEEDS) {
    const m = await matchSeed(api, text);
    const seed = m.candidates.find((c) => c.level > 1)?.key ?? m.candidates[0]?.key;
    if (!seed) continue;
    const kw = await keywordBaseline(text, seed);
    const prox = await proximityBaseline(seed);
    const s0 = await wander(api, { seeds: [seed], wander: 0, limit: K });
    const s5 = await wander(api, { seeds: [seed], wander: 0.5, limit: K });
    const s1 = await wander(api, { seeds: [seed], wander: 1, limit: K });

    // Union graph for validity checks of every method's targets.
    const ref = new GraphStore(tax);
    ref.addCategoryGraph(await api.categoryGraph(seed));
    const opened = new Set<string>();
    for (const r of [s0, s5, s1]) for (const n of r.fragment.nodes) if (n.kind === "entity" && n.expanded) opened.add(n.key);
    for (const n of (await api.categoryGraph(seed)).nodes.slice(0, 4)) opened.add(n.id);
    for (const id of opened) ref.addOverview(await api.entityOverview(id));
    const pathOf = (t: string) => {
      const p = strongestPath(ref, [nodeId("category", seed)], nodeId("category", t), { maxHops: 4 });
      return p ? { nodes: p.nodes, min: Math.min(...p.edges.map((e) => e.evidence.answers ?? e.evidence.mentions ?? 0)) } : null;
    };
    const push = (method: string, targets: string[]) => {
      const ps = targets.map(pathOf);
      rows.push({ method, seedText: text, seed, targets, paths: ps.map((p) => p?.nodes ?? null), minAnswers: ps.map((p) => p?.min ?? null) });
    };
    push("1. 키워드 검색 (/categories?q=)", kw);
    push("2. 그래프 근접도 (PPR, 허브 보정 없음)", prox);
    push("3a. Serendipity 익숙한 (w=0)", s0.discoveries.map((d) => d.target.key));
    push("3b. Serendipity 균형 (w=0.5)", s5.discoveries.map((d) => d.target.key));
    push("3c. Serendipity 예상 밖 (w=1)", s1.discoveries.map((d) => d.target.key));
  }

  const methods = [...new Set(rows.map((r) => r.method))];
  const table = methods.map((method) => {
    const rs = rows.filter((r) => r.method === method);
    const all = rs.flatMap((r) => r.targets.map((t, i) => ({ r, t, i })));
    const n = Math.max(1, all.length);
    const diversity = rs.reduce((a, r) => a + new Set(r.targets.map((t) => tax.topOf(t))).size / Math.max(1, r.targets.length), 0) / rs.length;
    const newTop = all.filter(({ r, t }) => tax.topOf(t) !== tax.topOf(r.seed)).length / n;
    const dist = all.reduce((a, { r, t }) => a + tax.distance(r.seed, t), 0) / n;
    const valid = all.filter(({ r, i }) => r.paths[i] !== null).length / n;
    const evidenced = all.filter(({ r, i }) => (r.minAnswers[i] ?? 0) >= 2).length / n;
    const counts = new Map<string, number>();
    for (const { t } of all) counts.set(t, (counts.get(t) ?? 0) + 1);
    const repeat = all.filter(({ t }) => (counts.get(t) ?? 0) > 1).length / n;
    return { method, results: all.length, diversity, newTop, dist, valid, evidenced, repeat };
  });

  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const md = [
    `| 방법 | 결과 수 | 큰 분야 다양성 | 다른 큰 분야 도달률 | 평균 분류 거리 | 관측 경로 있음 | 근거 확보율 (모든 관계 ≥2건) | 반복 추천 비율 |`,
    `|---|---:|---:|---:|---:|---:|---:|---:|`,
    ...table.map((t) => `| ${t.method} | ${t.results} | ${pct(t.diversity)} | ${pct(t.newTop)} | ${t.dist.toFixed(2)} | ${pct(t.valid)} | ${pct(t.evidenced)} | ${pct(t.repeat)} |`),
  ].join("\n");
  console.log(`mode: ${mode}\n\n${md}\n`);
  for (const text of SEEDS) {
    console.log(`\n## ${text}`);
    for (const r of rows.filter((x) => x.seedText === text)) console.log(`- ${r.method}: ${r.targets.map((t) => tax.get(t)?.name ?? t).join(", ") || "(없음)"}`);
  }
  mkdirSync("docs", { recursive: true });
  writeFileSync(
    `docs/evaluation-${mode}.json`,
    JSON.stringify({ mode, k: K, generatedAt: new Date().toISOString(), apiCalls: api.usage().calls, table, rows: rows.map((r) => ({ ...r, targetNames: r.targets.map((t) => tax.get(t)?.name ?? t) })) }, null, 2),
  );
})();
