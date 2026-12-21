import type { ScoreParts } from "./types";

/**
 * Serendipity score.
 *
 *   S = R^(1 - 0.6w) · (ε + N)^(2w) · B^w · E · H^(0.8w)
 *
 * w (wander) ∈ [0, 1] is the user's exploration dial:
 *   w = 0   → S = R · E          (familiar: relevance and evidence only)
 *   w = 0.5 → balanced
 *   w = 1   → novelty² · bridge · anti-hub, relevance softened but never removed
 *
 * R relevance   PPR mass from the seed, normalised to the best candidate
 * N novelty     taxonomy distance from the seed (0 same field … 1 meet only at the root)
 * B bridge      how much the path crosses top-level fields, and how mixed its pivots are
 * E evidence    geometric mean of observed edge strengths along the path
 * H hub         1 for niche pivots, → 0 for hubs named with everything
 *
 * Every factor is in (0, 1]. The score ranks candidates for one seed; it says
 * nothing about how good an idea is.
 */
export function serendipityScore(p: { relevance: number; novelty: number; bridge: number; evidence: number; hub: number }, wander: number): ScoreParts {
  const w = clamp01(wander);
  const R = clamp(p.relevance, 1e-4, 1);
  const N = clamp01(p.novelty);
  const B = clamp(p.bridge, 0.05, 1);
  const E = clamp(p.evidence, 1e-4, 1);
  const H = clamp(p.hub, 0.05, 1);
  const total = Math.pow(R, 1 - 0.6 * w) * Math.pow(0.05 + N, 2 * w) * Math.pow(B, w) * E * Math.pow(H, 0.8 * w);
  return { relevance: R, novelty: N, bridge: B, evidence: E, hub: H, total };
}

export function geometricMean(xs: number[]): number {
  if (!xs.length) return 0;
  return Math.exp(xs.reduce((a, x) => a + Math.log(Math.max(1e-6, x)), 0) / xs.length);
}

/** Gini–Simpson diversity of a list of labels: 0 when all equal, → 1 when all different. */
export function diversity(labels: string[]): number {
  if (labels.length < 2) return 0;
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  const n = labels.length;
  let s = 0;
  for (const c of counts.values()) s += (c / n) ** 2;
  return 1 - s;
}

/** Hub factor from degree: 1/(1+ln(1+deg)) rescaled so the least connected pivot is 1. */
export function hubFactor(degree: number, minDegree: number): number {
  const f = (d: number) => 1 / (1 + Math.log(1 + Math.max(0, d)));
  return clamp(f(degree) / f(minDegree), 0.05, 1);
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));
const clamp01 = (x: number) => clamp(x, 0, 1);
