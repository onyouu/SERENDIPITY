import type { Atlas, Crossing } from "../atlas/atlas";
import { josa } from "../engine/josa";
import { lineColor } from "../engine/lines";
import { fieldUrl, thingUrl } from "../genrank/links";
import { discoveryOfTheDay, doubles, otherDiscoveries } from "./discovery";
import { along, crossings, dist, toLine } from "./geometry";
import type { Plan } from "./plan";
import { exits, joinQuality, joinsBetween, THIN, varied, type Join } from "./quality";
import { findPath } from "./path";
import type { Evidence, FieldTag, MapLine, MapStop, MapView, Point, Source, Tag } from "./types";
import { WORLD } from "./world";

export type Plans = Record<string, Plan>;

export const stationAt = (slug: string) => `/station/${encodeURIComponent(slug)}`;
export const pathAt = (slugs: string[]) => `/path/${slugs.map(encodeURIComponent).join("/")}`;
export const partAt = (atlas: Atlas, key: string) => (atlas.isLine(key) ? `/line/${key}` : `/area/${key}`);

const lists = new WeakMap<Atlas, Map<string, string>>();
/** Slug → id of everything that has a station of its own. */
export function stationId(atlas: Atlas, slug: string): string | undefined {
  let m = lists.get(atlas);
  if (!m) lists.set(atlas, (m = new Map(Object.entries(atlas.data.things).map(([id, t]) => [t.slug, id]))));
  return m.get(slug);
}

export const thingTag = (c: Crossing): Tag => ({ name: c.thing.name, at: stationAt(c.thing.slug) });
export function fieldTag(atlas: Atlas, key: string): FieldTag {
  const top = atlas.tax.topOf(key);
  return { name: atlas.fieldName(key), at: partAt(atlas, key), color: lineColor(top), area: atlas.fieldName(top) };
}

/** Any address of the map → what to draw, or null when there is no such place. */
export function viewAt(atlas: Atlas, plans: Plans, path: string[], day: string): MapView | null {
  const [kind, a] = path;
  if (!kind) return world(atlas, day);
  if (kind === "area" && path.length === 2 && Object.hasOwn(plans, a) && !atlas.isField(a)) return area(atlas, plans[a], a);
  if (kind === "line" && path.length === 2 && atlas.isLine(a)) return atlas.isField(a) ? line(atlas, a) : bare(atlas, a, "이 노선의 역은 GenRank.com에서 바로 불러옵니다. 지금은 불러올 수 없습니다. 잠시 뒤에 다시 열어 주세요.");
  if (kind === "station" && path.length === 2) {
    const id = stationId(atlas, a);
    return id ? station(atlas, id) : null;
  }
  if (kind === "path" && path.length >= 3 && path.length <= 6) {
    const ids = path.slice(1).map((slug) => stationId(atlas, slug));
    return ids.every((id) => id) && new Set(ids).size === ids.length ? route(atlas, ids as string[]) : null;
  }
  return null;
}

/* ---------- level 1 and 2: lines that cross ---------- */

function world(atlas: Atlas, day: string): MapView {
  const keys = atlas.parts(null).filter((k) => WORLD.lines[k]);
  const net = network(atlas, WORLD, keys, (k) => lineColor(k), 0);
  const discovery = discoveryOfTheDay(atlas, day);
  const finds = doubles(atlas, day, 4);
  return {
    at: "/", kind: "world", title: "AI가 이어 놓은 세계", up: null, crumbs: [], size: WORLD.size, ...net,
    panel: {
      lead: "AI가 답할 때 여러 분야에서 함께 떠올리는 이름이 있습니다. 그 이름을 환승역으로 삼아 분야들을 이은 지도입니다. 노선이나 역을 눌러 들어가 보세요.",
      discovery: discovery ?? undefined,
      others: otherDiscoveries(atlas, day, 3),
      finds: finds.map((j) => find(atlas, j)),
      sources: [
        ...(discovery ? [...discovery.fields.map((f) => ({ label: f.name, url: fieldUrl(f.at!.split("/")[2]) })), ...discovery.stops.map((s) => ({ label: s.name, url: thingUrl(decodeURIComponent(s.at!.split("/")[2])) }))] : []),
        ...sourcesOf(finds),
      ].filter((s, i, all) => all.findIndex((x) => x.url === s.url) === i),
    },
  };
}

function area(atlas: Atlas, plan: Plan, key: string): MapView {
  const parts = atlas.parts(key).filter((k) => plan.lines[k]);
  const net = network(atlas, plan, parts, (_, i) => shade(lineColor(atlas.tax.topOf(key)), i, parts.length), 2);
  const name = atlas.fieldName(key);
  const out = exits(atlas, key, 6);
  return {
    at: `/area/${key}`, kind: "area", title: name, up: upOf(atlas, key), crumbs: crumbs(atlas, key), size: plan.size, ...net,
    panel: {
      lead: out.length ? "이 안에만 있는 줄 알았던 이름이 바깥의 이런 분야에서도 나옵니다." : "이번 주에는 바깥 분야와 함께 쓰는 이름이 없습니다.",
      finds: out.map((j) => find(atlas, j)),
      sources: [{ label: name, url: fieldUrl(key) }, ...sourcesOf(out)],
    },
  };
}

const sourcesOf = (joins: Join[]): Source[] => joins.map((j) => ({ label: j.thing.name, url: thingUrl(j.thing.slug) }));
const find = (atlas: Atlas, j: Join) => ({ stop: thingTag(j), fields: [fieldTag(atlas, j.a), fieldTag(atlas, j.b)] });

/** A level with more stations than this reads as a net, not a map. Transfers come first. */
export const MOST_STOPS = 70;

/** Lines from a plan, one transfer where two of them cross, and a few stations of their own in the gaps. */
function network(atlas: Atlas, plan: Plan, keys: string[], color: (key: string, i: number) => string, own: number): Pick<MapView, "lines" | "stops"> {
  const lines: MapLine[] = keys.map((key, i) => ({ key, name: atlas.fieldName(key), color: color(key, i), at: partAt(atlas, key), points: plan.lines[key], plate: null }));
  const used = new Set<string>();
  const stops: MapStop[] = [];
  const spots = keys.flatMap((a, i) => keys.slice(i + 1).flatMap((b, d) => {
    const at = crossings(plan.lines[a], plan.lines[b]);
    return at.length ? [{ i, j: i + 1 + d, at, joins: joinsBetween(atlas, a, b) }] : [];
  }));
  spots.sort((x, y) => (y.joins[0]?.quality ?? 0) - (x.joins[0]?.quality ?? 0));
  for (const s of spots) {
    for (const p of s.at) {
      const j = s.joins.find((x) => !used.has(x.id));
      if (!j) continue; // the tracks only pass over each other
      used.add(j.id);
      stops.push({ id: j.id, name: j.thing.name, p, colors: [lines[s.i].color, lines[s.j].color], lines: [s.i, s.j], transfer: true, at: stationAt(j.thing.slug), weight: 2 + j.quality });
    }
  }
  // Name plates sit at an end of the line that is clear of other tracks.
  lines.forEach((l, i) => {
    const ends = [l.points[0], l.points[l.points.length - 1]];
    const room = (p: Point) => Math.min(...lines.map((m, k) => (k === i ? Infinity : toLine(p, m.points))), ...lines.flatMap((m) => (m.plate ? [dist(p, m.plate) / 2] : [])), 200);
    l.plate = room(ends[0]) >= room(ends[1]) ? ends[0] : ends[1];
  });
  keys.forEach((key, i) => {
    const candidates = [...exits(atlas, key, own * 2), ...atlas.under(key).flatMap((f) => atlas.top(f).slice(0, 2))];
    let left = Math.min(own, MOST_STOPS - stops.length);
    for (const p of along(lines[i].points, 40)) {
      if (left <= 0) break;
      const clear =
        stops.every((s) => dist(s.p, p) > 100) && lines.every((m, k) => k === i || toLine(p, m.points) > 46) &&
        [lines[i].points[0], lines[i].points[lines[i].points.length - 1]].every((e) => dist(e, p) > 56) && lines[i].points.every((e) => dist(e, p) > 24);
      if (!clear) continue;
      const c = candidates.find((x) => !used.has(x.id));
      if (!c) break;
      used.add(c.id);
      left--;
      stops.push({ id: c.id, name: c.thing.name, p, colors: [lines[i].color], lines: [i], transfer: Object.keys(c.thing.in).length > 1, at: stationAt(c.thing.slug), weight: 1 });
    }
  });
  return { lines, stops };
}

/* ---------- level 3: one line and its stations ---------- */

function line(atlas: Atlas, key: string): MapView {
  const tag = fieldTag(atlas, key);
  const own = new Set([key]);
  const joins = varied(
    atlas.crossings(key).flatMap((c) => {
      const others = Object.keys(c.thing.in).filter((f) => !own.has(f)).map((b) => ({ ...c, a: key, b, quality: joinQuality(atlas, c.thing, key, b).total }));
      return others.length ? [others.sort((x, y) => y.quality - x.quality)[0]] : [];
    }),
    8, 2,
  );
  const picked = new Map<string, Crossing>(joins.map((j) => [j.id, j]));
  for (const c of atlas.top(key)) if (picked.size < 14 && c.thing.in[key]) picked.set(c.id, c);
  const order = byCompany([...picked.values()], key);

  // Two level rows joined by one turn, so a whole line fits a screen. Branches leave outwards only.
  const step = 170;
  const perRow = Math.max(1, Math.ceil(order.length / 2));
  const [top, bottom, left] = [330, 550, 170];
  const right = left + step * (perRow + 0.5);
  const back = order.length > perRow;
  const turn = 60;
  const points: Point[] = back
    ? [[left, top], [right, top], [right + turn, top + turn], [right + turn, bottom - turn], [right, bottom], [left, bottom]]
    : [[left, top], [right, top]];
  const lines: MapLine[] = [{ key, name: tag.name, color: tag.color, at: null, points, plate: points[0] }];
  const reach = [130, 215];
  const branches = [0, 0];
  const stops: MapStop[] = order.map((c, i) => {
    const row = i < perRow ? 0 : 1;
    const p: Point = row ? [right - step * (i - perRow + 0.5), bottom] : [left + step * (i + 1), top];
    const on = [0];
    const other = Object.keys(c.thing.in)
      .filter((f) => f !== key)
      .sort((a, b) => joinQuality(atlas, c.thing, key, b).total - joinQuality(atlas, c.thing, key, a).total)[0];
    if (other) {
      const end: Point = [p[0], p[1] + (row ? 1 : -1) * reach[branches[row]++ % 2]];
      const t = fieldTag(atlas, other);
      on.push(lines.push({ key: other, name: t.name, color: t.color, at: t.at, points: [p, end], plate: end }) - 1);
    }
    return { id: c.id, name: c.thing.name, p, colors: on.map((k) => lines[k].color), lines: on, transfer: on.length > 1, at: stationAt(c.thing.slug), weight: on.length > 1 ? 2 : 1 };
  });
  return {
    at: `/line/${key}`, kind: "line", title: tag.name, up: upOf(atlas, key), crumbs: crumbs(atlas, key), size: [right + turn + 60, back ? 880 : 660], lines, stops,
    panel: {
      lead: joins.length
        ? "나란한 역일수록 같은 답변에 함께 나오는 이름입니다. 갈라지는 길은 같은 이름이 있는 다른 분야로 이어집니다."
        : "나란한 역일수록 같은 답변에 함께 나오는 이름입니다. 이번 주에는 다른 분야와 함께 쓰는 이름이 없습니다.",
      finds: joins.slice(0, 5).map((j) => find(atlas, j)),
      sources: [{ label: tag.name, url: fieldUrl(key) }, ...sourcesOf(joins.slice(0, 5))],
      evidence: {
        rows: atlas.top(key).flatMap(({ thing: t }) => (t.in[key] ? [{ label: t.name, key: t.slug, rank: t.in[key][0], answers: t.in[key][1], url: thingUrl(t.slug), near: [] }] : [])),
      },
    },
  };
}

/** A line whose stations are not known: its place on the map, and where to look instead. */
export function bare(atlas: Atlas, key: string, lead: string): MapView {
  const tag = fieldTag(atlas, key);
  return {
    at: `/line/${key}`, kind: "line", title: tag.name, up: upOf(atlas, key), crumbs: crumbs(atlas, key), size: [900, 560],
    lines: [{ key, name: tag.name, color: tag.color, at: null, points: [[120, 280], [780, 280]], plate: [120, 280] }], stops: [],
    panel: { lead, elsewhere: fieldUrl(key), sources: [{ label: tag.name, url: fieldUrl(key) }] },
  };
}

/** Neighbours on the line are names that come up in the same answers: a greedy walk over co-mentions. */
function byCompany(list: Crossing[], field: string): Crossing[] {
  const tie = (a: Crossing, b: Crossing) => {
    const find = (x: Crossing, y: Crossing) => (x.thing.near[field] ?? []).findIndex(([slug]) => slug === y.thing.slug);
    const [i, j] = [find(a, b), find(b, a)];
    return (i < 0 ? 0 : 5 - i) + (j < 0 ? 0 : 5 - j);
  };
  const rest = [...list];
  const out = rest.splice(0, 1);
  while (rest.length) {
    const [head, tail] = [out[0], out[out.length - 1]];
    let best = { i: 0, value: -1, front: false };
    rest.forEach((c, i) => {
      if (tie(tail, c) > best.value) best = { i, value: tie(tail, c), front: false };
      if (tie(head, c) > best.value) best = { i, value: tie(head, c), front: true };
    });
    const [next] = rest.splice(best.i, 1);
    if (best.front) out.unshift(next);
    else out.push(next);
  }
  return out;
}

/* ---------- one station and every line through it ---------- */

const SPOKES: Point[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1], [1, 1], [-1, -1]];

function station(atlas: Atlas, id: string): MapView {
  const t = atlas.data.things[id];
  const fields = Object.keys(t.in).sort((a, b) => t.in[b][1] - t.in[a][1]);
  // One line runs through the station, more leave it one by one; areas take turns so eight spokes show variety.
  const shown = takeTurns(atlas, fields).slice(0, 8);
  const C: Point = [640, 420];
  const lines: MapLine[] = [];
  const stops: MapStop[] = [];
  const both = shown.length <= 2;
  const on: number[] = [];
  const seen = new Set([t.slug]);
  shown.forEach((f, i) => {
    const tag = fieldTag(atlas, f);
    const arms: Point[] = both ? (i === 0 ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) : [SPOKES[i]];
    const near = (t.near[f] ?? []).filter(([slug]) => !seen.has(slug)).slice(0, both ? 4 : 2);
    near.forEach(([slug]) => seen.add(slug));
    const place = (arm: Point, k: number): Point => {
      const d = (arm[0] && arm[1] ? 0.74 : arm[0] ? 1.15 : 0.82) * (150 + 140 * k);
      return [C[0] + arm[0] * d, C[1] + arm[1] * d];
    };
    const reach = both ? 1.75 : 1.8;
    const ends = arms.map((a) => place(a, reach));
    const index = lines.push({ key: f, name: tag.name, color: tag.color, at: tag.at, points: both ? [ends[1], C, ends[0]] : [C, ends[0]], plate: ends[0] }) - 1;
    on.push(index);
    near.forEach(([slug, name], k) => {
      const other = stationId(atlas, slug);
      const thing = other ? atlas.data.things[other] : undefined;
      stops.push({
        id: other ?? `${f}:${slug}`, name, p: place(arms[k % arms.length], Math.floor(k / arms.length)), colors: [tag.color], lines: [index],
        transfer: !!thing && Object.keys(thing.in).length > 1, at: other ? stationAt(slug) : null, weight: 1,
      });
    });
  });
  stops.push({ id, name: t.name, p: C, colors: on.map((i) => lines[i].color), lines: on, transfer: on.length > 1, at: null, weight: 9 });

  const far = fields.length > 1 ? closest(atlas, id) : null;
  const thin = fields.filter((f) => t.in[f][1] < THIN);
  const home = shown[0];
  return {
    at: stationAt(t.slug), kind: "station", title: t.name, up: partAt(atlas, home), crumbs: [...crumbs(atlas, home), { label: atlas.fieldName(home), at: partAt(atlas, home) }],
    size: [1280, 840], lines, stops,
    panel: {
      lead: far
        ? `${josa(t.name, "은/는")} ${far[0].name}에도 있고 ${far[1].name}에도 있습니다. 이 역에서 ${fields.length}개 노선이 만납니다.`
        : `이 지도에서 ${josa(t.name, "은/는")} ${atlas.fieldName(home)}에만 있습니다.`,
      places: shown.map((f) => ({
        field: fieldTag(atlas, f),
        near: (t.near[f] ?? []).map(([slug, name]) => ({ name, at: stationId(atlas, slug) ? stationAt(slug) : null })),
      })),
      caution: fields.length > 1 && thin.length ? `${thin.slice(0, 2).map((f) => atlas.fieldName(f)).join(", ")}에서는 언급이 적어, 우연히 섞였거나 이름만 같은 것일 수 있습니다.` : undefined,
      evidence: evidenceOf(atlas, id, fields),
      sources: [{ label: t.name, url: thingUrl(t.slug) }, ...shown.map((f) => ({ label: atlas.fieldName(f), url: fieldUrl(f) }))],
    },
  };
}

function takeTurns(atlas: Atlas, fields: string[]): string[] {
  const groups = new Map<string, string[]>();
  for (const f of fields) (groups.get(atlas.tax.topOf(f)) ?? groups.set(atlas.tax.topOf(f), []).get(atlas.tax.topOf(f))!).push(f);
  const out: string[] = [];
  for (let i = 0; out.length < fields.length; i++) for (const g of groups.values()) if (g[i]) out.push(g[i]);
  return out;
}

/** The two fields whose meeting here says most. */
function closest(atlas: Atlas, id: string): [FieldTag, FieldTag] {
  const t = atlas.data.things[id];
  const f = Object.keys(t.in);
  const pairs = f.flatMap((a, i) => f.slice(i + 1).map((b) => ({ a, b, q: joinQuality(atlas, t, a, b).total })));
  const best = pairs.sort((x, y) => y.q - x.q)[0];
  return [fieldTag(atlas, best.a), fieldTag(atlas, best.b)];
}

function evidenceOf(atlas: Atlas, id: string, fields: string[]): Evidence {
  const t = atlas.data.things[id];
  return {
    thing: id,
    rows: fields.map((f) => ({
      label: atlas.fieldName(f), key: f, rank: t.in[f][0], answers: t.in[f][1], url: fieldUrl(f),
      near: (t.near[f] ?? []).map(([slug, name, answers]) => ({ name, answers, url: thingUrl(slug) })),
    })),
  };
}

/* ---------- between two stations ---------- */

function route(atlas: Atlas, through: string[]): MapView {
  const things = through.map((id) => atlas.data.things[id]);
  const [from, to] = [through[0], through[through.length - 1]];
  const legs = through.slice(1).map((id, i) => findPath(atlas, through[i], id));
  const rides = legs.every((l) => l) ? legs.flatMap((l) => l!) : null;
  const base = { at: pathAt(things.map((t) => t.slug)), kind: "path" as const, title: `${josa(things[0].name, "과/와")} ${things[things.length - 1].name}`, up: "/", crumbs: [] };
  if (!rides) {
    const C: Point[] = [[260, 300], [820, 300]];
    return {
      ...base, size: [1080, 600], lines: [],
      stops: [from, to].map((id, i) => ({ id, name: atlas.data.things[id].name, p: C[i], colors: [lineColor(atlas.tax.topOf(Object.keys(atlas.data.things[id].in)[0]))], lines: [], transfer: false, at: stationAt(atlas.data.things[id].slug), weight: 9 })),
      panel: { lead: "이번 주 지도에서는 둘을 잇는 길을 찾지 못했습니다. 없는 연결을 지어내지 않고 그대로 보여 드립니다.", sources: things.map((t) => ({ label: t.name, url: thingUrl(t.slug) })) },
    };
  }
  // Level track with a 45 degree step at every change of line.
  const lines: MapLine[] = [];
  const nodes: Point[] = [[120, 200]];
  rides.forEach((r, i) => {
    const [x, y] = nodes[i];
    const tag = fieldTag(atlas, r.field);
    const dip = i % 2 ? -110 : 110;
    const end: Point = [x + 330, y + dip];
    nodes.push(end);
    lines.push({ key: r.field, name: tag.name, color: tag.color, at: tag.at, points: [[x, y], [x + 110, y], [x + 220, y + dip], end], plate: [x + 165, y + dip / 2] });
  });
  const ids = [from, ...rides.map((r) => r.to)];
  return {
    ...base, size: [nodes[nodes.length - 1][0] + 160, 510], lines,
    stops: ids.map((id, i) => {
      const on = [i - 1, i].filter((k) => lines[k]);
      return { id, name: atlas.data.things[id].name, p: nodes[i], colors: on.map((k) => lines[k].color), lines: on, transfer: on.length > 1, at: stationAt(atlas.data.things[id].slug), weight: 9 };
    }),
    panel: {
      lead: rides.length === 1 ? "같은 분야에 함께 있는 이름입니다." : `${rides.length - 1}번 갈아타면 만납니다. 갈아타는 역은 두 분야에 모두 있는 이름입니다.`,
      sources: [...rides.map((r) => ({ label: atlas.fieldName(r.field), url: fieldUrl(r.field) })), ...ids.map((id) => ({ label: atlas.data.things[id].name, url: thingUrl(atlas.data.things[id].slug) }))],
      rides: rides.map((r) => ({ field: fieldTag(atlas, r.field), from: thingTag({ id: r.from, thing: atlas.data.things[r.from] }), to: thingTag({ id: r.to, thing: atlas.data.things[r.to] }) })),
      evidence: {
        rows: rides.flatMap((r) => [r.from, r.to].map((id) => {
          const t = atlas.data.things[id];
          return { label: `${atlas.fieldName(r.field)}의 ${t.name}`, key: `${r.field}:${id}`, rank: t.in[r.field][0], answers: t.in[r.field][1], url: fieldUrl(r.field), near: [] };
        })),
      },
    },
  };
}

/* ---------- places in the tree ---------- */

function upOf(atlas: Atlas, key: string): string {
  let p = atlas.data.fields[key]?.parent ?? null;
  while (p && atlas.children(p).length === 1) p = atlas.data.fields[p].parent;
  return p ? partAt(atlas, p) : "/";
}

function crumbs(atlas: Atlas, key: string): MapView["crumbs"] {
  return atlas.tax.chain(key).slice(0, -1).filter((k) => atlas.children(k).length > 1).map((k) => ({ label: atlas.fieldName(k), at: partAt(atlas, k) }));
}

/** Lines of one area stay in the colour family of the area, far enough apart to follow with the eye. */
export function shade(hex: string, i: number, n: number): string {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const d = max - min || 1e-6;
  const h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  const s = Math.max(0.35, d / (1 - Math.abs(max + min - 1) || 1));
  const spread = n > 1 ? ((i * 0.618) % 1) * 130 - 65 : 0;
  const hue = (h + spread + 360) % 360;
  const sat = Math.min(0.8, s);
  // White text sits on these colours, so each is darkened until it reads at 4.5 to 1.
  let light = [0.3, 0.42, 0.35][i % 3];
  while (light > 0.15 && 1.05 / (luminance(hue, sat, light) + 0.05) < 4.6) light -= 0.01;
  return `hsl(${Math.round(hue)} ${Math.round(sat * 100)}% ${Math.round(light * 100)}%)`;
}

function luminance(h: number, s: number, l: number): number {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(0) + 0.7152 * f(8) + 0.0722 * f(4);
}

