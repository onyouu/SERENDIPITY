/**
 * GenRank.com API client (server only).
 *
 * Responsibilities, in order of a call:
 *  1. In-memory TTL cache (per serverless instance) keyed by path + sorted params.
 *  2. In-flight de-duplication: concurrent identical requests share one promise.
 *  3. Concurrency limit (default 3 at once) so a burst never trips the per-minute limit.
 *  4. Transport: real HTTPS with Bearer auth and Next.js persistent data cache
 *     (`next.revalidate`), or the labelled sample transport when no key is set.
 *  5. Retry with exponential backoff + jitter on 429 RATE_LIMITED and 503,
 *     honouring Retry-After, capped so a serverless function never hangs.
 *     429 QUOTA_EXCEEDED is never retried (it resets at midnight KST).
 *  6. Rate-limit / quota header tracking, exposed through `getUsage()`.
 */
import type { z } from "zod";
import { ApiError } from "./schemas";

export const API_BASE = "https://www.genrank.com/api/v2";

export type Params = Record<string, string | number | undefined | null>;

export interface TransportResponse {
  status: number;
  headers: Headers;
  body: unknown;
}

export type Transport = (path: string, params: Params) => Promise<TransportResponse>;

export class GenRankError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "GenRankError";
  }
}

export interface Usage {
  mode: "live" | "sample";
  calls: number;
  cacheHits: number;
  deduped: number;
  retries: number;
  errors: number;
  rateLimit?: { limit: number; remaining: number; reset: number };
  quota?: { dayLimit?: number; dayRemaining?: number; monthLimit?: number; monthRemaining?: number };
  stale?: string;
  lastUpdated?: string;
}

export interface ClientOptions {
  transport: Transport;
  mode: "live" | "sample";
  ttlMs?: number;
  maxEntries?: number;
  concurrency?: number;
  maxRetries?: number;
  maxWaitMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export function buildQuery(params: Params): string {
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => [k, String(v)] as [string, string]);
  return new URLSearchParams(entries).toString();
}

const num = (h: Headers, k: string) => {
  const v = h.get(k);
  if (v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export class GenRankClient {
  private cache = new Map<string, { at: number; value: unknown }>();
  private inflight = new Map<string, Promise<unknown>>();
  private active = 0;
  private queue: Array<() => void> = [];
  readonly usage: Usage;
  private opts: Required<Omit<ClientOptions, "transport" | "mode">> & Pick<ClientOptions, "transport" | "mode">;

  constructor(options: ClientOptions) {
    this.opts = {
      ttlMs: 6 * 60 * 60 * 1000,
      maxEntries: 800,
      concurrency: 3,
      maxRetries: 3,
      maxWaitMs: 12_000,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      ...options,
    };
    this.usage = { mode: options.mode, calls: 0, cacheHits: 0, deduped: 0, retries: 0, errors: 0 };
  }

  get mode() {
    return this.opts.mode;
  }

  async get<T>(path: string, params: Params, schema: z.ZodType<T>): Promise<T> {
    const key = `${path}?${buildQuery(params)}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < this.opts.ttlMs) {
      this.usage.cacheHits++;
      return hit.value as T;
    }
    const pending = this.inflight.get(key);
    if (pending) {
      this.usage.deduped++;
      return pending as Promise<T>;
    }
    const p = this.withSlot(() => this.fetchWithRetry(path, params))
      .then((body) => {
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
          throw new GenRankError(
            `Unexpected response shape from ${path}: ${parsed.error.issues[0]?.message ?? "invalid"}`,
            502,
            "SCHEMA_MISMATCH",
          );
        }
        this.remember(key, parsed.data);
        return parsed.data;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  private remember(key: string, value: unknown) {
    if (this.cache.size >= this.opts.maxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { at: Date.now(), value });
  }

  private async withSlot<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.opts.concurrency) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }

  private track(headers: Headers) {
    const limit = num(headers, "x-ratelimit-limit");
    if (limit !== undefined) {
      this.usage.rateLimit = {
        limit,
        remaining: num(headers, "x-ratelimit-remaining") ?? 0,
        reset: num(headers, "x-ratelimit-reset") ?? 0,
      };
    }
    const q = {
      dayLimit: num(headers, "x-quota-limit"),
      dayRemaining: num(headers, "x-quota-remaining"),
      monthLimit: num(headers, "x-quota-month-limit"),
      monthRemaining: num(headers, "x-quota-month-remaining"),
    };
    if (Object.values(q).some((v) => v !== undefined)) this.usage.quota = q;
    const stale = headers.get("x-genrank-stale");
    if (stale) this.usage.stale = stale;
    this.usage.lastUpdated = new Date().toISOString();
  }

  private async fetchWithRetry(path: string, params: Params): Promise<unknown> {
    let attempt = 0;
    for (;;) {
      this.usage.calls++;
      let res: TransportResponse;
      try {
        res = await this.opts.transport(path, params);
      } catch (e) {
        if (attempt < this.opts.maxRetries) {
          attempt++;
          this.usage.retries++;
          await this.opts.sleep(this.backoff(attempt));
          continue;
        }
        this.usage.errors++;
        throw new GenRankError(`Network error: ${(e as Error).message}`, 503, "NETWORK");
      }
      this.track(res.headers);
      if (res.status >= 200 && res.status < 300) return res.body;

      const err = ApiError.safeParse(res.body);
      const code = err.success ? err.data.code : `HTTP_${res.status}`;
      const message = err.success ? err.data.error : `GenRank API answered ${res.status}`;
      const retryAfter = num(res.headers, "retry-after") ?? (err.success ? err.data.retry_after_seconds ?? undefined : undefined);

      const retryable = (res.status === 429 && code !== "QUOTA_EXCEEDED") || res.status === 503 || res.status === 500;
      if (retryable && attempt < this.opts.maxRetries) {
        const wait = retryAfter !== undefined ? retryAfter * 1000 + 250 : this.backoff(attempt + 1);
        if (wait <= this.opts.maxWaitMs) {
          attempt++;
          this.usage.retries++;
          await this.opts.sleep(wait);
          continue;
        }
      }
      this.usage.errors++;
      throw new GenRankError(message, res.status, code, retryAfter);
    }
  }

  private backoff(attempt: number) {
    const base = 500 * 2 ** (attempt - 1);
    return Math.min(this.opts.maxWaitMs, base + Math.floor(Math.random() * 250));
  }
}

/** Real HTTPS transport. Only ever called on the server. */
export function httpTransport(apiKey: string, revalidateSeconds = 6 * 60 * 60): Transport {
  return async (path, params) => {
    const url = `${API_BASE}${path}?${buildQuery(params)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      // Persist across serverless invocations (Vercel Data Cache). Rankings change weekly.
      next: { revalidate: revalidateSeconds, tags: ["genrank"] },
    } as RequestInit);
    let body: unknown = null;
    const text = await res.text();
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { error: text.slice(0, 200), code: `HTTP_${res.status}` };
    }
    return { status: res.status, headers: res.headers, body };
  };
}
