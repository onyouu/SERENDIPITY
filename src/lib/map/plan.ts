import { crossings, dist, toLine, toSegment } from "./geometry";
import type { Point } from "./types";

/**
 * Draws a metro map for any set of lines: only 0, 45 and 90 degree track, at most two bends, and a
 * crossing for each pair of lines that has a transfer to show. Simulated annealing over the track
 * parameters, with a seeded generator so the same week always gives the same map.
 */
export interface Plan {
  size: [number, number];
  lines: Record<string, Point[]>;
}

const G = 20;
type Long = { long: true; flat: boolean; a: number; b: number; c: number; p: number; q: number; s: number; e: number };
type Short = { long: false; x: number; y: number; d: number; l: number };
type Gene = Long | Short;
const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1]];

export function planNetwork(keys: string[], wanted: Map<string, number>, options: { seed?: number; rounds?: number; steps?: number } = {}): Plan {
  let state = options.seed ?? 7;
  const rnd = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const n = keys.length;
  const want = (i: number, j: number) => wanted.get(pairKey(keys[i], keys[j])) ?? 0;
  const degree = keys.map((_, i) => keys.reduce((s, _k, j) => s + (i !== j && want(i, j) > 0 ? 1 : 0), 0));
  const W = Math.max(900, Math.round((520 + n * 90) / G) * G);
  const H = Math.max(560, Math.round((W * 0.62) / G) * G);
  const M = 60;
  const grid = (a: number, b: number) => Math.round((a + rnd() * (b - a)) / G) * G;

  const make = (i: number, flat = rnd() < 0.5): Gene => {
    if (degree[i] < 3 && n > 3) return { long: false, x: grid(M, W - M), y: grid(M, H - M), d: Math.floor(rnd() * 4), l: degree[i] ? grid(240, 420) : grid(140, 200) };
    const [L, B] = flat ? [W, H] : [H, W];
    return { long: true, flat, a: grid(M, B - M), b: grid(M, B - M), c: grid(M, B - M), p: grid(M, L * 0.6), q: grid(L * 0.3, L - M), s: grid(M, M + 80), e: L - grid(M, M + 80) };
  };
  const draw = (g: Gene): { pts: Point[]; bad: number } => {
    if (!g.long) {
      const [dx, dy] = DIR[g.d];
      const l = Math.round((g.l * (dx && dy ? 0.72 : 1)) / G) * G;
      return { pts: [[g.x, g.y], [g.x + dx * l, g.y + dy * l]], bad: 0 };
    }
    const x1 = g.p + Math.abs(g.b - g.a);
    const x2 = Math.max(g.q, x1 + 2 * G);
    const raw: Point[] = [[g.s, g.a], [g.p, g.a], [x1, g.b]];
    if (g.c !== g.b) raw.push([x2, g.b], [x2 + Math.abs(g.c - g.b), g.c]);
    const last = raw[raw.length - 1];
    const bad = Math.max(0, last[0] + 60 - g.e) + Math.max(0, g.s + 60 - g.p);
    raw.push([g.e, last[1]]);
    const pts = raw.filter((p, i) => !i || p[0] !== raw[i - 1][0] || p[1] !== raw[i - 1][1]);
    return { pts: g.flat ? pts : pts.map(([x, y]) => [y, x] as Point), bad };
  };

  const cost = (genes: Gene[]): number => {
    const drawn = genes.map(draw);
    const P = drawn.map((d) => d.pts);
    let c = 0;
    drawn.forEach(({ pts, bad }) => {
      if (bad) c += 30 + bad / 10;
      for (const [x, y] of pts) if (x < M || x > W - M || y < M || y > H - M) c += 40;
      c += (pts.length - 2) * 0.5;
    });
    const X: Array<{ i: number; j: number; p: Point }> = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const xs = crossings(P[i], P[j]);
        for (const p of xs) X.push({ i, j, p });
        const w = want(i, j);
        if (w && !xs.length) c += 6 + 9 * w;
        if (!w && xs.length) c += 4 * xs.length;
        if (xs.length > 1) c += 5 * (xs.length - 1);
        for (let a = 1; a < P[i].length; a++) {
          for (let b = 1; b < P[j].length; b++) {
            if (crossings([P[i][a - 1], P[i][a]], [P[j][b - 1], P[j][b]]).length) continue;
            const gap = Math.min(toSegment(P[i][a - 1], P[j][b - 1], P[j][b]), toSegment(P[i][a], P[j][b - 1], P[j][b]), toSegment(P[j][b - 1], P[i][a - 1], P[i][a]), toSegment(P[j][b], P[i][a - 1], P[i][a]));
            if (gap < 60) c += (60 - gap) / 8 + 2;
          }
        }
      }
    }
    X.forEach((x, k) => {
      for (let m = 0; m < k; m++) {
        const d = dist(x.p, X[m].p);
        if (d < 120) c += (120 - d) / 9;
      }
      P.forEach((line, l) => {
        for (const p of line) if (dist(p, x.p) < 40) c += 2;
        if (l !== x.i && l !== x.j) {
          const d = toLine(x.p, line);
          if (d < 44) c += (44 - d) / 8;
        }
      });
    });
    return c;
  };

  let best: Gene[] = [];
  let bestCost = Infinity;
  for (let round = 0; round < (options.rounds ?? 3); round++) {
    let genes = keys.map((_, i) => make(i, i % 2 === round % 2));
    let c = cost(genes);
    const steps = options.steps ?? 9000;
    for (let s = 0; s < steps; s++) {
      const heat = 12 * Math.pow(0.02, s / steps);
      const i = Math.floor(rnd() * n);
      const next = genes.slice();
      next[i] = rnd() < 0.15 ? make(i) : nudge(genes[i], rnd);
      const e = cost(next);
      if (e <= c || rnd() < Math.exp((c - e) / heat)) [genes, c] = [next, e];
    }
    if (c < bestCost) [best, bestCost] = [genes, c];
  }
  return { size: [W, H], lines: Object.fromEntries(best.map((g, i) => [keys[i], draw(g).pts])) };
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function nudge(g: Gene, rnd: () => number): Gene {
  const by = (rnd() < 0.5 ? -1 : 1) * G * Math.ceil(rnd() * 4);
  if (!g.long) {
    const k = (["x", "y", "l", "d"] as const)[Math.floor(rnd() * 4)];
    return k === "d" ? { ...g, d: Math.floor(rnd() * 4) } : { ...g, [k]: k === "l" ? Math.max(140, g.l + by) : g[k] + by };
  }
  const k = (["a", "b", "c", "p", "q", "s", "e"] as const)[Math.floor(rnd() * 7)];
  const next = { ...g, [k]: g[k] + by };
  if (rnd() < 0.2) next.b = next.a;
  if (rnd() < 0.2) next.c = next.b;
  return next;
}
