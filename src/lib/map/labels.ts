import type { MapView, Point } from "./types";

type Box = [x: number, y: number, w: number, h: number];
export interface Label {
  i: number;
  text: string;
  /** top left corner and size, in map units */
  box: Box;
}
export interface Plate extends Label {
  color: string;
}

export const LABEL_PX = 14;
export const PLATE_PX = 13;
/** Room around the map, in screen pixels, for name plates that stand past the end of a line. */
export const PAD = 104;

const width = (s: string, px: number) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 0.98 : c === " " ? 0.3 : 0.6), 0) * px;
/** "슈카월드 (유튜브 채널)" is 슈카월드 on a map; the full name is in the panel. */
export const shortName = (name: string, max = 15) => {
  const s = name.replace(/\s*\([^)]*\)\s*$/, "") || name;
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

const hit = (a: Box, b: Box) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

function crosses([x, y, w, h]: Box, a: Point, b: Point): boolean {
  // Liang–Barsky clip of the segment against the box
  let [t0, t1] = [0, 1];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-dx, a[0] - x], [dx, x + w - a[0]], [-dy, a[1] - y], [dy, y + h - a[1]]]) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 <= t1;
}

/**
 * Text keeps its size on screen while the map scales, so zooming in makes room and more names
 * appear. Important stations choose their spot first; a name that would cover another stays hidden.
 */
export function placeLabels(view: Pick<MapView, "lines" | "stops" | "size">, k: number, radius: (transfer: boolean) => number): { labels: Label[]; plates: Plate[] } {
  const taken: Box[] = [];
  const plates: Plate[] = [];
  // Text beyond the room at the side would be cut off by the edge of the screen.
  const room = PAD * 0.85;
  const off = ([x, , w]: Box) => x * k < -room || (x + w - view.size[0]) * k > room;
  const dots: Box[] = view.stops.map((s) => {
    const r = radius(s.transfer) + 2 / k;
    return [s.p[0] - r, s.p[1] - r, 2 * r, 2 * r];
  });
  const segments = view.lines.flatMap((l) => l.points.slice(1).map((b, i) => [l.points[i], b] as const));

  view.lines.forEach((l, i) => {
    if (!l.plate) return;
    // Far out there is only room for the first word of "콘텐츠 및 미디어".
    const text = shortName(k < 0.42 ? l.name.split(" 및 ")[0] : l.name, 18);
    const [w, h] = [(width(text, PLATE_PX) + 18) / k, 26 / k];
    const at = ([x, y]: Point): Box => [x - w / 2, y - h / 2, w, h];
    const last = l.points.length - 1;
    const ends = [[l.points[0], l.points[1]], [l.points[last], l.points[last - 1]]].filter(([p]) => p !== undefined);
    const start = ends.findIndex(([p]) => p[0] === l.plate![0] && p[1] === l.plate![1]);
    // Like a terminus sign: just past the end of the track, else on it, else at the other end.
    const spots = start < 0 ? [at(l.plate)] : [ends[start], ends[1 - start]].flatMap(([p, q]) => {
      const [dx, dy] = [Math.sign(p[0] - q[0]), Math.sign(p[1] - q[1])];
      const past: Point = dy ? [p[0] + (dx * w) / 4, p[1] + (dy * h) / 2] : [p[0] + (dx * w) / 2, p[1]];
      return [at(past), at(p), at([past[0], past[1] - h * 1.1]), at([past[0], past[1] + h * 1.1])];
    });
    const cost = (box: Box) => 9 * Number(off(box)) + 6 * taken.filter((t) => hit(t, box)).length + 4 * dots.filter((t) => hit(t, box)).length + segments.filter(([a, b]) => !l.points.includes(a) && crosses(box, a, b)).length;
    // A branch ends in its plate, so there is only one end to choose from.
    const best = spots.slice(0, l.points.length === 2 && l.points[0] !== l.plate ? 4 : undefined).map((box, n) => ({ box, c: cost(box) + n * 0.1 })).sort((x, y) => x.c - y.c)[0];
    taken.push(best.box);
    plates.push({ i, text, box: best.box, color: l.color });
  });

  const labels: Label[] = [];
  const order = view.stops.map((_, i) => i).sort((a, b) => view.stops[b].weight - view.stops[a].weight);
  for (const i of order) {
    const s = view.stops[i];
    const text = shortName(s.name);
    const px = s.weight >= 9 ? LABEL_PX + 4 : LABEL_PX;
    const [w, h] = [(width(text, px) + 6) / k, (px + 5) / k];
    const gap = radius(s.transfer) + 3 / k;
    const d = gap * 0.75;
    const [x, y] = s.p;
    const spots: Box[] = [
      [x + d, y - d - h, w, h], [x - d - w, y - d - h, w, h], [x + d, y + d, w, h], [x - d - w, y + d, w, h],
      [x - w / 2, y - gap - h, w, h], [x - w / 2, y + gap, w, h], [x + gap, y - h / 2, w, h], [x - gap - w, y - h / 2, w, h],
    ];
    let best: { box: Box; cost: number } | null = null;
    spots.forEach((box, n) => {
      if (off(box) || taken.some((t) => hit(t, box)) || dots.some((t, m) => m !== i && hit(t, box))) return;
      const cost = segments.filter(([a, b]) => crosses(box, a, b)).length + n * 0.01;
      if (!best || cost < best.cost) best = { box, cost };
    });
    const chosen = best as { box: Box; cost: number } | null;
    if (!chosen || (chosen.cost >= 2 && s.weight < 2)) continue;
    taken.push(chosen.box);
    labels.push({ i, text, box: chosen.box });
  }
  return { labels, plates };
}
