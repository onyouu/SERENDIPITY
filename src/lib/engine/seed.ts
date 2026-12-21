import { josa } from "./josa";
import type { Api } from "../genrank/api";
import { Taxonomy } from "./taxonomy";
import { keywords, similarity } from "./text";
import type { SeedCandidate } from "./types";

let taxonomyCache: { at: number; tax: Taxonomy } | null = null;

export async function getTaxonomy(api: Api): Promise<Taxonomy> {
  if (taxonomyCache && Date.now() - taxonomyCache.at < 6 * 3600_000) return taxonomyCache.tax;
  const tax = new Taxonomy(await api.categories());
  taxonomyCache = { at: Date.now(), tax };
  return tax;
}

export function resetTaxonomyCache() {
  taxonomyCache = null;
}

/**
 * Seed matching: free text -> GenRank categories.
 *  1. local lexical match of keywords (+ lexicon expansions) against all category names
 *  2. GenRank's own category search (names and measured question texts) for the top keywords
 *  3. GenRank entity search (brand / concept names) -> the categories those entities are ranked in
 * Each signal is kept as a human-readable reason so the user can see why a field was chosen.
 * Calls: 1 (taxonomy, cached) + up to 2 category searches + 1 entity search.
 */
export async function matchSeed(api: Api, text: string, opts: { maxApiQueries?: number } = {}): Promise<{ candidates: SeedCandidate[]; keywords: string[] }> {
  const tax = await getTaxonomy(api);
  const kws = keywords(text);
  const primary = kws.filter((k) => k.weight === 1).map((k) => k.term);
  const scores = new Map<string, SeedCandidate>();
  const bump = (key: string, s: number, reason: SeedCandidate["reasons"][number]) => {
    const t = tax.get(key);
    if (!t) return;
    const c = scores.get(key) ?? { key, label: t.name, level: t.level, top: tax.topOf(key), score: 0, reasons: [] };
    c.score += s;
    if (!c.reasons.some((r) => r.kind === reason.kind && r.detail === reason.detail)) c.reasons.push(reason);
    scores.set(key, c);
  };

  // 1. Local lexical match. Expansions of one word count once (best match per source word),
  //    and a field that covers several different words of the sentence gets a bonus.
  const covered = new Map<string, Set<string>>();
  for (const node of tax.all()) {
    const perSource = new Map<string, { s: number; detail: string }>();
    const names = [node.name, node.nameEn ?? ""].filter(Boolean);
    for (const k of kws) {
      let best = 0;
      for (const n of names) {
        const nl = n.toLowerCase();
        const sim = nl.includes(k.term) ? 1 : similarity(k.term, n);
        best = Math.max(best, sim);
      }
      if (best < 0.5) continue;
      const src = k.from ?? k.term;
      const sc = best * k.weight * (node.level > 1 ? 1 : 0.4);
      if (sc > (perSource.get(src)?.s ?? 0)) {
        perSource.set(src, { s: sc, detail: k.from ? `"${k.from}" → "${k.term}" ⊂ ${node.name}` : `"${k.term}" ⊂ ${node.name}` });
      }
    }
    for (const [src, v] of perSource) bump(node.key, v.s, { kind: "lexical", detail: v.detail });
    if (perSource.size) covered.set(node.key, new Set(perSource.keys()));
  }

  // 2. GenRank category search (matches names and the texts of measured questions).
  const maxQ = opts.maxApiQueries ?? 2;
  const queryTerms = [...primary].sort((a, b) => b.length - a.length).slice(0, maxQ);
  const searches = await Promise.allSettled(queryTerms.map((q) => (q.length >= 2 ? api.searchCategories(q) : Promise.reject())));
  searches.forEach((res, i) => {
    if (res.status !== "fulfilled") return;
    for (const c of res.value.categories.slice(0, 8)) {
      const kind = c.match?.kind ?? "name";
      const base = kind === "exact" ? 1.6 : kind === "name" ? 1.2 : 0.9;
      bump(c.key, base * (c.match?.score ?? 0.6) * ((c.level ?? 1) > 1 ? 1 : 0.4), {
        kind: kind === "question" ? "question" : "name",
        detail: kind === "question" ? `질문 문장에 "${queryTerms[i]}" 포함` : `분야 이름에 "${queryTerms[i]}" 포함`,
      });
    }
  });

  // 3. Entity search: "노션" or "다윈" seeds a field through the entity's categories.
  const entityQuery = text.trim().length <= 20 ? text.trim() : primary[0];
  if (entityQuery && entityQuery.length >= 2) {
    try {
      const ents = await api.searchEntities(entityQuery);
      for (const e of ents.entities.slice(0, 3)) {
        const strength = e.match?.kind === "exact" ? 1.4 : 0.8;
        for (const c of e.categories ?? []) bump(c.key, strength * (e.match?.score ?? 0.6), { kind: "entity", detail: `${josa(e.name, "이/가")} 순위에 오른 분야` });
      }
    } catch {
      /* entity search is optional */
    }
  }

  for (const [key, srcs] of covered) {
    const c = scores.get(key);
    if (c && srcs.size > 1) c.score *= 1 + 0.5 * (srcs.size - 1);
  }
  const candidates = [...scores.values()].sort((a, b) => b.score - a.score).slice(0, 8);
  return { candidates, keywords: kws.map((k) => k.term) };
}
