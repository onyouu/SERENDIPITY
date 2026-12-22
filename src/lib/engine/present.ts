import type { Atlas } from "../atlas/atlas";
import { fieldUrl, thingUrl } from "../genrank/links";
import { actionFor } from "./actions";
import { josa } from "./josa";
import { lineColor } from "./lines";
import type { GNode, Step, Tryout } from "./types";
import type { Hop } from "./walk";

export const fieldId = (key: string) => `category:${key}`;
export const thingId = (id: string) => `entity:${id}`;

export function fieldNode(atlas: Atlas, key: string): GNode {
  return {
    id: fieldId(key),
    kind: "category",
    key,
    label: atlas.fieldName(key),
    url: fieldUrl(key),
    href: `/line/${key}`,
    color: lineColor(atlas.tax.topOf(key)),
  };
}

export function thingNode(atlas: Atlas, id: string): GNode {
  const t = atlas.thing(id)!;
  const fields = Object.keys(t.in);
  return { id: thingId(id), kind: "entity", key: id, label: t.name, url: thingUrl(t.slug), href: `/station/${encodeURIComponent(t.slug)}`, fields: fields.length };
}

export function stepsOf(atlas: Atlas, hops: Hop[]): Step[] {
  return hops.map((h) => {
    const t = atlas.thing(h.via)!;
    return {
      from: fieldNode(atlas, h.from),
      via: thingNode(atlas, h.via),
      to: fieldNode(atlas, h.to),
      fromRank: t.in[h.from][0],
      fromAnswers: t.in[h.from][1],
      toRank: t.in[h.to][0],
      toAnswers: t.in[h.to][1],
    };
  });
}

export const pathOf = (hops: Hop[]) => (hops.length ? [fieldId(hops[0].from), ...hops.flatMap((h) => [thingId(h.via), fieldId(h.to)])] : []);

/** "스타벅스는 커피 1위이면서 커피머신 45위입니다." */
export function stepSentence(s: Step): string {
  return `${josa(s.via.label, "은/는")} ${s.from.label} ${s.fromRank}위이면서 ${s.to.label} ${s.toRank}위입니다.`;
}

/**
 * Three things to try in the field a path ends in. Things named together with the last bridge come
 * first (the network), then the best ranked ones. Platforms ranked in many fields are left out,
 * because "넷플릭스" is where one watches, not something new to watch.
 */
export function tryouts(atlas: Atlas, field: string, via?: string, limit = 3): Tryout[] {
  const bridge = via ? atlas.thing(via) : undefined;
  const wide = (slug: string) => {
    const t = atlas.thingBySlug(slug)?.thing;
    return !!t && Object.keys(t.in).length >= 4;
  };
  const out: Tryout[] = [];
  const add = (slug: string, name: string, why: string) => {
    if (out.length >= limit || slug === bridge?.slug || wide(slug) || out.some((x) => x.slug === slug)) return;
    const a = actionFor(field, name);
    out.push({ name, slug, url: thingUrl(slug), why, action: { label: a.label, href: a.href } });
  };
  for (const [slug, name, answers] of bridge?.near[field] ?? []) {
    add(slug, name, `${josa(bridge!.name, "과/와")} 같은 답변 ${answers}건에 함께 나옴`);
  }
  for (const [, slug, name, rank, answers] of atlas.top(field)) add(slug, name, `${atlas.fieldName(field)} ${rank}위, 답변 ${answers}건`);
  return out;
}

/** Reads a shared path back. Every crossing has to be in this week's atlas, so a link cannot claim a tie that was not measured. */
export function readPath(atlas: Atlas, ids: string[]): Hop[] | null {
  if (ids.length < 3 || ids.length > 13 || ids.length % 2 === 0) return null;
  const hops: Hop[] = [];
  for (let i = 0; i + 2 < ids.length; i += 2) {
    const [from, via, to] = [ids[i], ids[i + 1], ids[i + 2]].map((x, k) => (x.startsWith(k === 1 ? "entity:" : "category:") ? x.slice(x.indexOf(":") + 1) : ""));
    const places = via && Object.hasOwn(atlas.data.things, via) ? atlas.data.things[via].in : null;
    if (!places || !Object.hasOwn(places, from) || !Object.hasOwn(places, to) || from === to) return null;
    hops.push({ from, via, to });
  }
  return hops;
}
