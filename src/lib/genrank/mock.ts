/**
 * Sample transport: answers the documented GenRank.com API v2 routes from the
 * synthetic world in mock-data.ts. Used only when GENRANK_API_KEY is absent.
 * Response shapes follow https://www.genrank.com/api/v2/docs.md; values are fake.
 */
import { CROSS_PAIRS, DOMAINS, LEAVES, MODELS, NEIGHBORS, TOP } from "./mock-data";
import type { Params, Transport } from "./client";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface World {
  cats: Map<string, { key: string; name_ko: string; name_en: string; level: number; parent_key: string | null }>;
  leafEntities: Map<string, string[]>;
  entityByName: Map<string, { id: string; slug: string; name: string; leaves: string[] }>;
  entityById: Map<string, { id: string; slug: string; name: string; leaves: string[] }>;
  pairs: Map<string, number>; // "idA|idB" sorted -> answers
  questions: Map<string, Array<{ id: string; slug: string; text: string; intent: string }>>;
}

const WEEK = "2026-12-13";
const FROM_WEEK = "2026-11-22";

let world: World | null = null;
/** "leaf|entityId" pairs that are weak (few mentions) memberships. */
const weak = new Set<string>();

function pairKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function buildWorld(): World {
  const cats: World["cats"] = new Map();
  for (const t of TOP) cats.set(t.key, { key: t.key, name_ko: t.ko, name_en: t.en, level: 1, parent_key: null });
  for (const l of LEAVES) cats.set(l.key, { key: l.key, name_ko: l.ko, name_en: l.en, level: 2, parent_key: l.parent ?? null });

  const entityByName: World["entityByName"] = new Map();
  weak.clear();
  const leafEntities: World["leafEntities"] = new Map();
  for (const l of LEAVES) {
    const ids: string[] = [];
    for (const name of l.entities) {
      let e = entityByName.get(name);
      if (!e) {
        const h = hash(name).toString(36);
        e = { id: `smp_${h}`, slug: `sample-${h}`, name, leaves: [] };
        entityByName.set(name, e);
      }
      e.leaves.push(l.key);
      ids.push(e.id);
    }
    leafEntities.set(l.key, ids);
  }
  // Weak memberships in related leaves (appended after the leaf's own entities, so they rank low).
  for (const l of LEAVES) {
    const related = NEIGHBORS[l.key] ?? [];
    l.entities.forEach((name, pos) => {
      const e = entityByName.get(name)!;
      const h = hash(`weak:${name}`);
      const count = pos < 2 ? 2 : h % 3 === 0 ? 1 : 0;
      for (let k = 0; k < count && related.length; k++) {
        const target = related[(h >>> (k * 3)) % related.length];
        if (e.leaves.includes(target)) continue;
        e.leaves.push(target);
        weak.add(`${target}|${e.id}`);
        leafEntities.get(target)?.push(e.id);
      }
    });
  }
  const entityById = new Map([...entityByName.values()].map((e) => [e.id, e]));

  const pairs: World["pairs"] = new Map();
  const add = (a: string, b: string, n: number) => {
    if (a === b || n <= 0) return;
    const k = pairKey(a, b);
    pairs.set(k, (pairs.get(k) ?? 0) + n);
  };
  for (const [leaf, all] of leafEntities) {
    const ids = all.filter((id) => !weak.has(`${leaf}|${id}`));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const n = Math.floor(24 / (1 + i + j)) + (hash(leaf + ids[i] + ids[j]) % 3) - 1;
        if (n >= 2) add(ids[i], ids[j], n);
      }
    }
  }
  for (const [leaf, all] of leafEntities) {
    const strong = all.filter((id) => !weak.has(`${leaf}|${id}`));
    for (const id of all.filter((x) => weak.has(`${leaf}|${x}`))) {
      const partner = strong[hash(leaf + id) % Math.min(3, strong.length)];
      if (partner) add(id, partner, 1 + (hash(id + leaf) % 4));
    }
  }
  for (const [a, b, n] of CROSS_PAIRS) {
    const ea = entityByName.get(a);
    const eb = entityByName.get(b);
    if (ea && eb) add(ea.id, eb.id, n);
  }

  const questions: World["questions"] = new Map();
  for (const l of LEAVES) {
    const texts = l.questions ?? [
      `${l.ko} 추천해 줘`,
      `요즘 가장 인기 있는 ${l.ko}는 뭐야?`,
      `처음 시작하는 사람에게 좋은 ${l.ko} 알려줘`,
    ];
    const intents = ["best", "choose", "compare"];
    questions.set(
      l.key,
      texts.map((text, i) => ({ id: `q_${hash(text).toString(36)}`, slug: `${l.key}-q${i + 1}`, text, intent: intents[i % 3] })),
    );
  }
  return { cats, leafEntities, entityByName, entityById, pairs, questions };
}

function w(): World {
  if (!world) world = buildWorld();
  return world;
}

const meta = () => ({
  sample: true,
  notice: "SAMPLE DATA — synthetic values shaped like the GenRank.com API. Not GenRank.com findings.",
  language: "ko",
  week_start: WEEK,
  methodology_version: "sample",
  generated_at: new Date().toISOString(),
});

function catRef(key: string) {
  const c = w().cats.get(key)!;
  return { key: c.key, name_ko: c.name_ko, name_en: c.name_en, level: c.level, geo_mode: "country" };
}

function subtreeLeaves(key: string): string[] {
  const c = w().cats.get(key);
  if (!c) return [];
  if (c.level === 2) return [key];
  return [...w().cats.values()].filter((x) => x.parent_key === key).map((x) => x.key);
}

function mentionsIn(leaf: string, entityId: string): number {
  const ids = w().leafEntities.get(leaf) ?? [];
  const pos = ids.indexOf(entityId);
  if (pos < 0) return 0;
  if (weak.has(`${leaf}|${entityId}`)) return 1 + (hash(leaf + entityId) % 6);
  return Math.round(140 / Math.pow(1 + pos, 0.9)) + (hash(leaf + entityId) % 12);
}

function rankedEntities(key: string) {
  const score = new Map<string, number>();
  for (const leaf of subtreeLeaves(key)) {
    for (const id of w().leafEntities.get(leaf) ?? []) score.set(id, (score.get(id) ?? 0) + mentionsIn(leaf, id));
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id, answers], i) => ({ id, answers, rank: i + 1 }));
}

function categoryRow(key: string) {
  const c = w().cats.get(key)!;
  const ranked = rankedEntities(key);
  const qs = subtreeLeaves(key).reduce((n, l) => n + (w().questions.get(l)?.length ?? 0), 0);
  return {
    ...catRef(key),
    parent_key: c.parent_key,
    questions: qs,
    regional_questions: 0,
    brands: ranked.length,
    leaders: ranked.slice(0, 3).map((r) => {
      const e = w().entityById.get(r.id)!;
      return { id: e.id, slug: e.slug, name: e.name, score: r.answers / 10 };
    }),
  };
}

function coMentions(entityId: string) {
  const out: Array<{ id: string; slug: string; name: string; answers: number; questions: number; surfaces: number }> = [];
  for (const [k, n] of w().pairs) {
    const [a, b] = k.split("|");
    if (a !== entityId && b !== entityId) continue;
    const other = w().entityById.get(a === entityId ? b : a)!;
    out.push({ id: other.id, slug: other.slug, name: other.name, answers: n, questions: Math.max(1, Math.ceil(n / 3)), surfaces: Math.min(6, 1 + (n % 6)) });
  }
  return out.sort((x, y) => y.answers - x.answers);
}

type Out = { status: number; body: unknown };
const notFound = (what: string): Out => ({ status: 404, body: { error: `No such ${what} in this language`, code: "NOT_FOUND" } });

function route(path: string, p: Params): Out {
  if (p.language !== "ko" && !path.startsWith("/methodology")) {
    return { status: 400, body: { error: "The sample dataset only has language=ko", code: "VALIDATION_ERROR" } };
  }
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);

  if (parts[0] === "categories" && parts.length === 1) {
    let rows = [...w().cats.keys()].map(categoryRow);
    const q = typeof p.q === "string" ? p.q.trim() : "";
    if (q) {
      if (q.length < 2) return { status: 400, body: { error: "q must be 2 to 100 characters", code: "VALIDATION_ERROR" } };
      const ql = q.toLowerCase();
      rows = rows
        .map((r) => {
          if (r.key === ql || r.name_ko === q || r.name_en?.toLowerCase() === ql) return { ...r, match: { kind: "exact", score: 1 } };
          if (r.name_ko.includes(q) || (r.name_en ?? "").toLowerCase().includes(ql)) return { ...r, match: { kind: "name", score: 0.8 } };
          const hits = subtreeLeaves(r.key).flatMap((l) => w().questions.get(l) ?? []).filter((x) => x.text.includes(q)).length;
          if (hits > 0) return { ...r, match: { kind: "question", score: Math.min(0.7, 0.3 + hits * 0.1) } };
          return null;
        })
        .filter((r): r is NonNullable<typeof r> => r !== null)
        .sort((a, b) => b.match.score - a.match.score || (b.level ?? 0) - (a.level ?? 0));
    }
    return { status: 200, body: { meta: meta(), total: rows.length, categories: rows } };
  }

  if (parts[0] === "categories" && parts.length >= 2) {
    const key = parts[1];
    if (!w().cats.has(key)) return notFound("category");
    const sub = parts[2];
    if (!sub) {
      const c = w().cats.get(key)!;
      return {
        status: 200,
        body: {
          meta: meta(),
          category: categoryRow(key),
          ancestors: c.parent_key ? [catRef(c.parent_key)] : [],
          children: [...w().cats.values()].filter((x) => x.parent_key === key).map((x) => categoryRow(x.key)),
          rollup: { weeks_measured: 8, latest_week: WEEK, methodology_version: "sample" },
        },
      };
    }
    if (sub === "graph") {
      const limit = Math.min(100, Math.max(5, Number(p.nodes ?? 50)));
      const minAnswers = Math.max(1, Number(p.min_answers ?? 2));
      const ranked = rankedEntities(key).slice(0, limit);
      const ids = new Set(ranked.map((r) => r.id));
      const edges: Array<{ a: string; b: string; answers: number; questions: number; surfaces: number }> = [];
      for (const [k, n] of w().pairs) {
        const [a, b] = k.split("|");
        if (ids.has(a) && ids.has(b) && n >= minAnswers) edges.push({ a, b, answers: n, questions: Math.max(1, Math.ceil(n / 3)), surfaces: Math.min(6, 1 + (n % 6)) });
      }
      const top = w().cats.get(key)!.parent_key ?? key;
      const domains = (DOMAINS[top] ?? []).slice(0, Number(p.domains ?? 10)).map(([domain, type], i) => ({ domain, type, answers: 40 - i * 6 + (hash(key + domain) % 7) }));
      const links = domains.flatMap((d) => ranked.slice(0, 4).map((r, i) => ({ domain: d.domain, entity_id: r.id, answers: Math.max(1, Math.floor(d.answers / (2 + i))) })));
      return {
        status: 200,
        body: {
          meta: meta(),
          category: catRef(key),
          window: { from_week: FROM_WEEK, to_week: WEEK, weeks: 4 },
          nodes: ranked.map((r) => {
            const e = w().entityById.get(r.id)!;
            return { id: e.id, slug: e.slug, name: e.name, rank: r.rank, answers: r.answers };
          }),
          edges,
          sources: {
            domains,
            entities: ranked.slice(0, 4).map((r) => ({ id: r.id, slug: w().entityById.get(r.id)!.slug, name: w().entityById.get(r.id)!.name, rank: r.rank })),
            links,
          },
        },
      };
    }
    if (sub === "questions") {
      const qs = subtreeLeaves(key).flatMap((l) => w().questions.get(l) ?? []);
      const limit = Number(p.limit ?? 100);
      return {
        status: 200,
        body: {
          meta: meta(),
          category: { ...catRef(key), priority: null, t: null },
          questions: qs.slice(0, limit).map((q) => ({ ...q, topic: null, region_id: null, status: "active", weeks_measured: 8, first_measured_week: "2026-10-25" })),
          total: qs.length,
        },
      };
    }
    return notFound("route");
  }

  if (parts[0] === "entities" && parts[1] === "search") {
    const q = typeof p.q === "string" ? p.q.trim() : "";
    if (q.length < 2) return { status: 400, body: { error: "q or domain is required (q: 2 to 100 characters)", code: "VALIDATION_ERROR" } };
    const limit = Math.min(20, Number(p.limit ?? 10));
    const hits = [...w().entityByName.values()]
      .map((e) => {
        const kind = e.name === q ? "exact" : e.name.includes(q) || q.includes(e.name) ? "name" : null;
        return kind ? { e, kind, score: kind === "exact" ? 1 : 0.7 } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    return {
      status: 200,
      body: {
        meta: meta(),
        entities: hits.map(({ e, kind, score }) => ({
          id: e.id,
          slug: e.slug,
          name: e.name,
          type: "brand",
          aliases: [],
          website: null,
          region_id: null,
          parent_entity_id: null,
          categories: e.leaves.map(catRef),
          score_summary: { inclusion_rate_4w: null, trials_4w: null, mentions_4w: e.leaves.reduce((n, l) => n + mentionsIn(l, e.id), 0), questions: e.leaves.length * 2 },
          match: { kind, score },
        })),
      },
    };
  }

  if (parts[0] === "entities" && parts[1] && (parts[2] === "overview" || parts[2] === "graph")) {
    const e = w().entityById.get(parts[1]) ?? [...w().entityById.values()].find((x) => x.slug === parts[1]);
    if (!e) return notFound("entity");
    const cms = coMentions(e.id).slice(0, 30);
    const top = w().cats.get(e.leaves[0])?.parent_key ?? "concepts";
    const sources = (DOMAINS[top] ?? []).map(([domain, type], i) => ({ domain, type, answers: 20 - i * 3 + (hash(e.id + domain) % 5), questions: 3, surfaces: 4 }));
    if (parts[2] === "graph") {
      return { status: 200, body: { meta: meta(), entity: { id: e.id, slug: e.slug, name: e.name }, scope: "national", window: { to_week: WEEK, weeks: 4 }, co_mentions: cms, sources } };
    }
    const categories = e.leaves.map((l) => {
      const ids = w().leafEntities.get(l) ?? [];
      return { ...catRef(l), rank: ids.indexOf(e.id) + 1, total: ids.length, score: mentionsIn(l, e.id) / 10, mentions_4w: mentionsIn(l, e.id), questions: Math.min(3, 1 + (hash(l + e.id) % 3)) };
    });
    const questions = e.leaves.flatMap((l) => (w().questions.get(l) ?? []).slice(0, 2)).slice(0, 10).map((q) => ({
      slug: q.slug,
      text: q.text,
      status: "active",
      from_week: FROM_WEEK,
      to_week: WEEK,
      inclusion_rate_4w: 0.2 + (hash(q.slug + e.id) % 60) / 100,
      mean_rank: 1 + (hash(e.id + q.slug) % 5),
      models: MODELS.map((m) => ({ model_id: m.model_id, trials: 4, mentions: hash(m.model_id + e.id + q.slug) % 5, mean_rank: 2, cited: null })),
    }));
    const mentions = categories.reduce((n, c) => n + c.mentions_4w, 0);
    return {
      status: 200,
      body: {
        meta: meta(),
        entity: {
          id: e.id,
          slug: e.slug,
          name: e.name,
          type: "brand",
          aliases: [],
          website: null,
          region_id: null,
          parent_entity_id: null,
          categories: e.leaves.map(catRef),
          description: null,
          region: null,
          parent: null,
          score_summary: { inclusion_rate_4w: 0.3, trials_4w: 96, mentions_4w: mentions, questions: questions.length },
        },
        categories,
        questions,
        co_mentions: cms,
        sources,
        regions: [],
        trend: [],
        runs: [],
        partial: [],
      },
    };
  }

  if (parts[0] === "models") return { status: 200, body: { meta: meta(), models: MODELS.map((m) => ({ ...m, effective_from: "2026-12-06", web_search: true, collection: "api" })), retired: [] } };
  if (parts[0] === "runs") return { status: 200, body: { meta: meta(), runs: [{ id: "sample-run", week_start: WEEK, scope: "national", language: "ko", trigger_type: "sample", status: "completed", questions_total: 160, questions_completed: 160, started_at: null, completed_at: null, routes: null }] } };
  return notFound("route");
}

export const sampleTransport: Transport = async (path, params) => {
  await new Promise((r) => setTimeout(r, 15 + (hash(path) % 40)));
  const { status, body } = route(path, params);
  const headers = new Headers({
    "x-ratelimit-limit": "30",
    "x-ratelimit-remaining": "29",
    "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 60),
    "x-sample-data": "1",
  });
  return { status, headers, body };
};

/** Exposed for tests. */
export function sampleWorldStats() {
  const x = w();
  return { categories: x.cats.size, entities: x.entityById.size, pairs: x.pairs.size };
}
