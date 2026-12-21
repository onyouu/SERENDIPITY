import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { GenRankClient, GenRankError, buildQuery, type Transport } from "@/lib/genrank/client";

const ok = (body: unknown, headers: Record<string, string> = {}) => ({ status: 200, headers: new Headers(headers), body });
const S = z.object({ v: z.number() });

describe("GenRankClient", () => {
  it("builds stable sorted queries and drops empty params", () => {
    expect(buildQuery({ b: 2, a: "x", c: undefined, d: "" })).toBe("a=x&b=2");
  });

  it("caches responses and de-duplicates concurrent identical requests", async () => {
    const t = vi.fn<Transport>(async () => ok({ v: 1 }));
    const c = new GenRankClient({ transport: t, mode: "live" });
    const [a, b] = await Promise.all([c.get("/x", { language: "ko" }, S), c.get("/x", { language: "ko" }, S)]);
    await c.get("/x", { language: "ko" }, S);
    expect(a).toEqual({ v: 1 });
    expect(b).toEqual({ v: 1 });
    expect(t).toHaveBeenCalledTimes(1);
    expect(c.usage.deduped).toBe(1);
    expect(c.usage.cacheHits).toBe(1);
  });

  it("retries 429 RATE_LIMITED after Retry-After and records rate-limit headers", async () => {
    const sleep = vi.fn(async (_ms: number) => {});
    let n = 0;
    const t: Transport = async () =>
      ++n === 1
        ? { status: 429, headers: new Headers({ "retry-after": "2", "x-ratelimit-limit": "30", "x-ratelimit-remaining": "0" }), body: { error: "slow down", code: "RATE_LIMITED" } }
        : ok({ v: 2 }, { "x-ratelimit-limit": "30", "x-ratelimit-remaining": "29", "x-quota-limit": "1000", "x-quota-remaining": "998" });
    const c = new GenRankClient({ transport: t, mode: "live", sleep });
    await expect(c.get("/y", {}, S)).resolves.toEqual({ v: 2 });
    expect(sleep).toHaveBeenCalledWith(2250);
    expect(c.usage.retries).toBe(1);
    expect(c.usage.quota?.dayRemaining).toBe(998);
  });

  it("never retries QUOTA_EXCEEDED", async () => {
    const t = vi.fn<Transport>(async () => ({ status: 429, headers: new Headers({ "retry-after": "3600" }), body: { error: "day used", code: "QUOTA_EXCEEDED" } }));
    const c = new GenRankClient({ transport: t, mode: "live", sleep: async () => {} });
    await expect(c.get("/z", {}, S)).rejects.toMatchObject({ code: "QUOTA_EXCEEDED", status: 429 });
    expect(t).toHaveBeenCalledTimes(1);
  });

  it("backs off on 503 and gives up after maxRetries", async () => {
    const t = vi.fn<Transport>(async () => ({ status: 503, headers: new Headers(), body: { error: "busy", code: "UNAVAILABLE" } }));
    const sleep = vi.fn(async (_ms: number) => {});
    const c = new GenRankClient({ transport: t, mode: "live", sleep, maxRetries: 2 });
    await expect(c.get("/w", {}, S)).rejects.toBeInstanceOf(GenRankError);
    expect(t).toHaveBeenCalledTimes(3);
    const waits = (sleep.mock.calls as unknown as number[][]).map((c) => c[0]);
    expect(waits[1]).toBeGreaterThan(waits[0]);
  });

  it("does not wait longer than maxWaitMs for a long Retry-After", async () => {
    const t = vi.fn<Transport>(async () => ({ status: 429, headers: new Headers({ "retry-after": "50" }), body: { error: "x", code: "RATE_LIMITED" } }));
    const c = new GenRankClient({ transport: t, mode: "live", sleep: async () => {}, maxWaitMs: 5000 });
    await expect(c.get("/v", {}, S)).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfter: 50 });
    expect(t).toHaveBeenCalledTimes(1);
  });

  it("rejects responses that do not match the schema", async () => {
    const c = new GenRankClient({ transport: async () => ok({ v: "nope" }), mode: "live" });
    await expect(c.get("/s", {}, S)).rejects.toMatchObject({ code: "SCHEMA_MISMATCH" });
  });

  it("retries network failures", async () => {
    let n = 0;
    const t: Transport = async () => {
      if (++n < 3) throw new Error("ECONNRESET");
      return ok({ v: 3 });
    };
    const c = new GenRankClient({ transport: t, mode: "live", sleep: async () => {} });
    await expect(c.get("/n", {}, S)).resolves.toEqual({ v: 3 });
  });

  it("limits concurrency", async () => {
    let active = 0;
    let peak = 0;
    const t: Transport = async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return ok({ v: 1 });
    };
    const c = new GenRankClient({ transport: t, mode: "live", concurrency: 2 });
    await Promise.all(Array.from({ length: 8 }, (_, i) => c.get(`/p${i}`, {}, S)));
    expect(peak).toBe(2);
  });
});
