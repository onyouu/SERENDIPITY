import type { Point } from "./types";

export const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Where two segments cross, if they do. */
export function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (!den) return null;
  const q = [c[0] - a[0], c[1] - a[1]];
  const t = (q[0] * s[1] - q[1] * s[0]) / den;
  const u = (q[0] * r[1] - q[1] * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * r[0], a[1] + t * r[1]] : null;
}

export function crossings(p: Point[], q: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < p.length; i++) {
    for (let j = 1; j < q.length; j++) {
      const x = crossing(p[i - 1], p[i], q[j - 1], q[j]);
      if (x && !out.some((o) => dist(o, x) < 1)) out.push(x);
    }
  }
  return out;
}

export function toSegment(p: Point, a: Point, b: Point): number {
  const r = [b[0] - a[0], b[1] - a[1]];
  const t = ((p[0] - a[0]) * r[0] + (p[1] - a[1]) * r[1]) / (r[0] ** 2 + r[1] ** 2 || 1);
  const k = Math.min(1, Math.max(0, t));
  return dist(p, [a[0] + k * r[0], a[1] + k * r[1]]);
}

export function toLine(p: Point, line: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, toSegment(p, line[i - 1], line[i]));
  return best;
}

/** Points along a polyline, `step` apart. */
export function along(line: Point[], step: number): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.floor(dist(a, b) / step);
    for (let k = 0; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / Math.max(1, n), a[1] + ((b[1] - a[1]) * k) / Math.max(1, n)]);
  }
  return out;
}
