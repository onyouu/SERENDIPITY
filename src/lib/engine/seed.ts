import type { Atlas } from "../atlas/atlas";
import { josa } from "./josa";
import { keywords, LEXICON, similarity } from "./text";
import type { SeedCandidate } from "./types";

const squash = (s: string) => s.toLowerCase().replace(/[\s·,.()'"“”‘’\-_/]/g, "");

/**
 * Free text → fields to start from, with the reason for each.
 *  1. a thing on the map that the text names ("다이소", "넷플릭스 말고"): its own fields, path starts with it
 *  2. field names that share words with the text (particles stripped, small lexicon for synonyms)
 *  3. a well known thing of a field (top ten) that the text names
 * Fields without a way out this week are kept, but never placed above one that has.
 */
export function matchSeed(atlas: Atlas, text: string, limit = 8): SeedCandidate[] {
  const found = new Map<string, SeedCandidate>();
  const add = (key: string, score: number, reason: string, via?: string) => {
    if (!atlas.isLine(key)) return;
    const exits = atlas.crossings(key).length;
    const c = found.get(key);
    if (!c) found.set(key, { key, label: atlas.fieldName(key), score, reason, via, exits });
    else {
      if (score > c.score) (c.reason = reason), (c.via = via ?? c.via);
      c.score = Math.max(c.score, score) + 0.2 * Math.min(c.score, score);
    }
  };

  const whole = squash(text);
  const words = new Set(text.split(/\s+/).flatMap((t) => [squash(t), ...keywords(t).filter((k) => k.weight === 1).map((k) => squash(k.term))]).filter((x) => x.length >= 2));
  /** 1 = the text is the name, 0.8 = one of its words is, 0 = not named */
  const named = (name: string) => {
    const n = squash(name.replace(/\s*\([^)]*\)\s*$/, ""));
    if (n.length < 2) return 0;
    if (n === whole) return 1;
    if (words.has(n)) return 0.8;
    return n.length >= 4 && whole.includes(n) ? 0.75 : 0;
  };

  for (const [id, t] of Object.entries(atlas.data.things)) {
    const hit = named(t.name);
    if (!hit) continue;
    Object.entries(t.in)
      .sort((a, b) => a[1][0] - b[1][0])
      .slice(0, 4)
      .forEach(([f, [rank]], i) => add(f, hit * (3 - 0.2 * i), `${josa(t.name, "이/가")} ${rank}위인 분야`, id));
  }
  for (const key of atlas.fieldKeys()) {
    for (const { thing } of atlas.top(key)) {
      const hit = named(thing.name);
      if (hit) add(key, hit * 2.6, josa(thing.name, "이/가"));
    }
  }

  // A word that names a thing is not also read as a common noun (아이유 is not 아이).
  const namedThing = [...found.values()].some((c) => c.score >= 3);
  const kws = namedThing ? [] : keywords(text);
  for (const key of atlas.lineKeys()) {
    const name = atlas.fieldName(key);
    const flat = name.toLowerCase();
    const area = atlas.fieldName(atlas.data.fields[key].parent ?? key).toLowerCase();
    const nameWords = flat.split(/[\s,()]+/);
    const bySource = new Map<string, { s: number; word: string }>();
    for (const k of kws) {
      // One syllable is inside too many names (술 in 미술); it only counts through the lexicon.
      if (k.term.length < 2) continue;
      // 여행 inside 여행가방 is another thing; the lexicon knows better where such a word leads.
      const partial = !k.from && !!LEXICON[k.term] && flat.includes(k.term) && !nameWords.includes(k.term);
      const sim = partial ? 0.5 : flat.includes(k.term) ? 1 : similarity(k.term, name) >= 0.5 ? similarity(k.term, name) : area.includes(k.term) ? 0.7 : 0;
      if (sim < 0.5) continue;
      const src = k.from ?? k.term;
      const s = sim * k.weight * (squash(name) === squash(k.term) ? 1.3 : 1);
      if (s > (bySource.get(src)?.s ?? 0)) bySource.set(src, { s, word: k.from ? `${k.from} → ${k.term}` : k.term });
    }
    if (!bySource.size) continue;
    const parts = [...bySource.values()];
    const total = Math.max(...parts.map((p) => p.s)) * (1 + 0.5 * (parts.length - 1));
    add(key, 2 * total, `분야 이름과 맞는 말: ${parts.map((p) => p.word).join(", ")}`);
  }

  // What a line leads to is unknown until it is read, so one that was not read is not marked down.
  const open = (c: SeedCandidate) => c.exits > 0 || !atlas.isField(c.key);
  return [...found.values()]
    .sort((a, b) => Number(open(b)) - Number(open(a)) || b.score - a.score || b.exits - a.exits)
    .slice(0, limit);
}
