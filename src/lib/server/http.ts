import "server-only";
import { NextResponse } from "next/server";
import { GenRankError } from "../genrank/client";

const MESSAGES: Record<string, string> = {
  UNKNOWN_SEED: "그 분야를 찾지 못했습니다. 다른 시작 분야를 골라 주세요.",
  PATH_UNOBSERVED: "이 경로의 관계를 GenRank.com 데이터에서 다시 확인하지 못했습니다.",
  PATH_FORMAT: "경로 형식이 올바르지 않습니다.",
  PATH_LENGTH: "경로 길이가 올바르지 않습니다.",
  PATH_ENDS_MUST_BE_FIELDS: "경로는 분야에서 시작해 분야에서 끝나야 합니다.",
  NODE_FORMAT: "열 수 없는 대상입니다.",
  RATE_LIMITED: "GenRank.com API 분당 한도에 닿았습니다. 잠시 뒤 다시 시도해 주세요.",
  QUOTA_EXCEEDED: "오늘 GenRank.com API 호출 한도를 모두 썼습니다. 이미 탐색된 경로는 계속 열 수 있고, 새 탐색은 자정(KST) 이후 가능합니다.",
  UNAVAILABLE: "GenRank.com이 제때 응답하지 않았습니다. 잠시 뒤 다시 시도해 주세요.",
  NOT_FOUND: "GenRank.com에 해당 항목이 없습니다.",
  LOCAL_RATE_LIMIT: "요청이 너무 잦습니다. 몇 초 뒤 다시 시도해 주세요.",
  BAD_REQUEST: "요청 값이 올바르지 않습니다.",
};

export function errorResponse(e: unknown) {
  if (e instanceof GenRankError) {
    const status = e.status >= 400 && e.status < 600 ? e.status : 502;
    return NextResponse.json(
      { error: MESSAGES[e.code] ?? "GenRank.com API 호출에 실패했습니다.", code: e.code, retryAfter: e.retryAfter ?? null },
      { status, headers: e.retryAfter ? { "Retry-After": String(e.retryAfter) } : undefined },
    );
  }
  const code = e instanceof Error ? e.message : "INTERNAL";
  if (MESSAGES[code]) {
    const status = code === "LOCAL_RATE_LIMIT" ? 429 : code === "PATH_UNOBSERVED" ? 422 : 400;
    return NextResponse.json({ error: MESSAGES[code], code }, { status });
  }
  console.error("[serendipity] unexpected error", e);
  return NextResponse.json({ error: "예상하지 못한 오류가 발생했습니다.", code: "INTERNAL" }, { status: 500 });
}

/** Per-instance token bucket per client address, protecting the shared GenRank quota. */
const buckets = new Map<string, { tokens: number; at: number }>();
const LIMIT = Number(process.env.SERENDIPITY_REQUESTS_PER_MINUTE) || 20;

/** Per-IP token bucket that protects the shared GenRank quota. */
export function guard(req: Request, cost = 1, perMinute = LIMIT) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const b = buckets.get(ip) ?? { tokens: perMinute, at: now };
  b.tokens = Math.min(perMinute, b.tokens + ((now - b.at) / 60_000) * perMinute);
  b.at = now;
  if (b.tokens < cost) {
    buckets.set(ip, b);
    throw new Error("LOCAL_RATE_LIMIT");
  }
  b.tokens -= cost;
  buckets.set(ip, b);
  if (buckets.size > 5000) buckets.clear();
}

export function json(data: unknown, maxAge = 300) {
  return NextResponse.json(data, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 12}` } });
}
