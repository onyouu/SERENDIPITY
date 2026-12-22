import type { Atlas, Crossing } from "../atlas/atlas";
import type { AtlasThing } from "../atlas/types";
import { similarity } from "../engine/text";
import { hubOf, rarity, sat } from "../engine/walk";

/** Ranked in more fields than this (Netflix, YouTube, Samsung) joins anything to anything, so it explains nothing. */
export const MOST_FIELDS = 6;
/** Fewer answers than this on either side is shown with a caution. */
export const THIN = 4;

/** Fields that list who exists rather than what something is about. */
const DIRECTORIES = ["orgs-companies", "orgs-brands", "orgs-professional", "orgs-government", "orgs-media", "software-ecommerce-shopping", "software-platforms", "services-financial-payments", "services-subscription", "services-hosting", "people-business", "digital-identities"];
export const isDirectory = (field: string) => DIRECTORIES.includes(field);

/**
 * How much one shared name says about two fields. Every factor is in (0, 1]; they multiply because
 * a join that fails one of them is not saved by the others.
 *
 *  trust     both fields' answers name it often (the weaker side decides)
 *  grounded  other names keep it company on both sides, so it is not a stray mention or a namesake
 *  rare      it is ranked in few fields
 *  distance  the fields are far apart in GenRank's tree and share few names
 *  sense     the field names are not two wordings of one subject, and neither field is a directory:
 *            that a snack brand is also listed under "brands" connects nothing
 */
export function joinQuality(atlas: Atlas, t: AtlasThing, a: string, b: string) {
  const [x, y] = [t.in[a][1], t.in[b][1]];
  const trust = sat(Math.min(x, y), 3) * (0.6 + 0.4 * sat(Math.max(x, y), 20));
  const grounded = t.near[a]?.length && t.near[b]?.length ? 1 : 0.5;
  const rare = Object.keys(t.in).length > MOST_FIELDS ? 0.05 : hubOf(t);
  const distance = (0.25 + 0.75 * atlas.tax.novelty(a, b)) * rarity(atlas, a, b, 0.7);
  const alike = similarity(atlas.fieldName(a), atlas.fieldName(b));
  const sense = (alike > 0.3 ? 0.4 : 1) * (isDirectory(a) || isDirectory(b) ? 0.35 : 1);
  return { trust, grounded, rare, distance, sense, total: trust * grounded * rare * distance * sense };
}

export interface Join extends Crossing {
  a: string;
  b: string;
  quality: number;
}

/** The best pair of fields for a thing, one from each side. */
export function bestJoin(atlas: Atlas, c: Crossing, inA: (f: string) => boolean, inB: (f: string) => boolean): Join | null {
  const places = Object.keys(c.thing.in);
  let best: Join | null = null;
  for (const a of places) {
    if (!inA(a)) continue;
    for (const b of places) {
      if (a === b || !inB(b)) continue;
      const quality = joinQuality(atlas, c.thing, a, b).total;
      if (!best || quality > best.quality) best = { ...c, a, b, quality };
    }
  }
  return best;
}

/** Transfers between two areas of the map (any level of the tree), best first. */
export function joinsBetween(atlas: Atlas, a: string, b: string): Join[] {
  const [A, B] = [new Set(atlas.under(a)), new Set(atlas.under(b))];
  const seen = new Set<string>();
  const out: Join[] = [];
  for (const f of A) {
    for (const c of atlas.crossings(f)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const j = bestJoin(atlas, c, (x) => A.has(x), (x) => B.has(x));
      if (j) out.push(j);
    }
  }
  return out.sort((x, y) => y.quality - x.quality);
}

/** Transfers that leave a part of the map, best first, at most `perField` into the same field. */
export function exits(atlas: Atlas, key: string, limit: number, perField = 1): Join[] {
  const own = new Set(atlas.under(key));
  const seen = new Set<string>();
  const all: Join[] = [];
  for (const f of own) {
    for (const c of atlas.crossings(f)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const j = bestJoin(atlas, c, (x) => own.has(x), (x) => !own.has(x));
      if (j) all.push(j);
    }
  }
  return varied(all, limit, perField);
}

/** Best first, but no field may take the list over. */
export function varied(all: Join[], limit: number, perField: number): Join[] {
  const uses = new Map<string, number>();
  const out: Join[] = [];
  for (const j of all.sort((x, y) => y.quality - x.quality)) {
    if (out.length === limit) break;
    if ((uses.get(j.b) ?? 0) >= perField) continue;
    uses.set(j.b, (uses.get(j.b) ?? 0) + 1);
    out.push(j);
  }
  return out;
}
