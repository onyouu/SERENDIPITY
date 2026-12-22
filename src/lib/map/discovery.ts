import type { Atlas } from "../atlas/atlas";
import { josa } from "../engine/josa";
import { isDirectory, joinQuality, joinsBetween, varied, type Join } from "./quality";
import type { Discovery } from "./types";
import { fieldTag, pathAt, stationId, thingTag } from "./views";

/** Ends of a discovery should mean something to a passer-by: no apps, banks, courses or accessories. */
const DRY = [
  "software-", "digital-", "content-online", "content-news", "orgs-communities", "concepts-business", "concepts-career", "activities-learning", "people-educators", "places-study-cafes",
  "services-financial-", "services-auto-", "services-telecom-", "services-home-", "services-travel-", "services-education-",
  "products-office-", "products-electronics-", "products-pets-", "products-home-", "products-health-", "products-baby-",
];
const plain = (field: string) => !isDirectory(field) && !DRY.some((p) => field.startsWith(p));

interface Hop {
  via: string;
  from: string;
  to: string;
  quality: number;
}
interface Chain {
  hops: [Hop, Hop];
  ends: [string, string];
  quality: number;
}

const ranked = new WeakMap<Atlas, Chain[]>();

/**
 * Ways between two names that never share a field: two transfers, three areas. Both transfers have
 * to be good joins on their own, and each end is a name that comes up beside its transfer.
 */
export function discoveries(atlas: Atlas): Chain[] {
  const known = ranked.get(atlas);
  if (known) return known;
  const { things } = atlas.data;
  const area = (f: string) => atlas.tax.topOf(f);
  const leaving = new Map<string, Hop[]>();
  for (const [via, t] of Object.entries(things)) {
    const fields = Object.keys(t.in).filter((f) => !isDirectory(f) && t.in[f][1] >= 3);
    if (fields.length < 2 || Object.keys(t.in).length > 4) continue;
    for (const from of fields) {
      for (const to of fields) {
        if (area(from) === area(to)) continue;
        const quality = joinQuality(atlas, t, from, to).total;
        if (quality > 0.12) (leaving.get(from) ?? leaving.set(from, []).get(from)!).push({ via, from, to, quality });
      }
    }
  }
  const all: Chain[] = [];
  for (const first of [...leaving.values()].flat()) {
    if (!plain(first.from)) continue;
    for (const second of leaving.get(first.to) ?? []) {
      if (second.via === first.via || !plain(second.to) || first.from >= second.to || area(first.from) === area(second.to)) continue;
      const beside = (f: string, via: string, not: string) =>
        (things[via].near[f] ?? []).map(([slug]) => stationId(atlas, slug)).find((id) => id && !things[id].in[not] && id !== first.via && id !== second.via);
      const [left, right] = [beside(first.from, first.via, first.to), beside(second.to, second.via, second.from)];
      if (!left || !right || left === right) continue;
      if (Object.keys(things[left].in).some((f) => things[right].in[f])) continue;
      all.push({ hops: [first, second], ends: [left, right], quality: Math.sqrt(first.quality * second.quality) });
    }
  }
  // The atlas changes weekly, so two weeks of good ones are enough; no name may carry them all.
  const uses = new Map<string, number>();
  const out: Chain[] = [];
  for (const c of all.sort((x, y) => y.quality - x.quality)) {
    const keys = [c.hops[0].via, c.hops[1].via, ...c.ends, `${c.hops[0].from} ${c.hops[1].to}`];
    if (keys.some((k, i) => (uses.get(k) ?? 0) >= (i < 4 ? 2 : 1))) continue;
    for (const k of keys) uses.set(k, (uses.get(k) ?? 0) + 1);
    out.push(c);
    if (out.length === 14) break;
  }
  ranked.set(atlas, out);
  return out;
}

export function discoveryOfTheDay(atlas: Atlas, day: string): Discovery | null {
  const list = discoveries(atlas);
  if (!list.length) return null;
  return discoveryAt(atlas, day, 0);
}

/** Ways that were shown before this one, so that somebody who liked it has more to follow. */
export function otherDiscoveries(atlas: Atlas, day: string, n: number): Array<{ name: string; at: string }> {
  return Array.from({ length: Math.min(n, discoveries(atlas).length - 1) }, (_, i) => {
    const d = discoveryAt(atlas, day, i + 1);
    const [a, z] = [d.stops[0].name, d.stops[d.stops.length - 1].name];
    return { name: `${josa(a, "과/와")} ${z}`, at: d.at };
  });
}

function discoveryAt(atlas: Atlas, day: string, back: number): Discovery {
  const list = discoveries(atlas);
  const c = list[(Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) - back) % list.length];
  const ids = [c.ends[0], c.hops[0].via, c.hops[1].via, c.ends[1]];
  return {
    stops: ids.map((id) => thingTag({ id, thing: atlas.data.things[id] })),
    fields: [c.hops[0].from, c.hops[0].to, c.hops[1].to].map((f) => fieldTag(atlas, f)),
    at: pathAt(ids.map((id) => atlas.data.things[id].slug)),
    day,
    fact: `${josa(atlas.data.things[ids[0]].name, "과/와")} ${josa(atlas.data.things[ids[3]].name, "은/는")} 이 지도의 어떤 노선에도 함께 있지 않습니다. 두 번 갈아타면 만납니다.`,
  };
}

/** Names that stand in two far apart areas at once, a few a day. */
export function doubles(atlas: Atlas, day: string, n: number): Join[] {
  const areas = atlas.parts(null);
  // A product and the service that sells it are neighbours, not two worlds.
  const trade = (k: string) => k === "products" || k === "services";
  const all = areas.flatMap((a, i) => areas.slice(i + 1).filter((b) => !(trade(a) && trade(b))).flatMap((b) => joinsBetween(atlas, a, b).filter((j) => plain(j.a) && plain(j.b) && j.quality > 0.35).slice(0, 4)));
  const best = varied(all, n * 3, 2);
  const start = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) * n;
  return best.length <= n ? best : Array.from({ length: n }, (_, i) => best[(start + i) % best.length]);
}

/** Today in Korea, YYYY-MM-DD. */
export const today = (now = new Date()) => new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
