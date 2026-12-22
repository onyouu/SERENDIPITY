import "server-only";

/** Per-instance token bucket per client address, protecting the shared GenRank quota. */
const buckets = new Map<string, { tokens: number; at: number }>();
const PER_MINUTE = Number(process.env.SERENDIPITY_REQUESTS_PER_MINUTE) || 20;

export function allowed(address: string, now = Date.now()): boolean {
  const b = buckets.get(address) ?? { tokens: PER_MINUTE, at: now };
  b.tokens = Math.min(PER_MINUTE, b.tokens + ((now - b.at) / 60_000) * PER_MINUTE);
  b.at = now;
  if (buckets.size > 5000) buckets.clear();
  buckets.set(address, b);
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

export const addressOf = (h: Headers) => (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
