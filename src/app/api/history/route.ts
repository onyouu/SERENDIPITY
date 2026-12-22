import { NextResponse } from "next/server";
import { getAtlas } from "@/lib/atlas";
import { getApi } from "@/lib/genrank";
import { GenRankError } from "@/lib/genrank/client";
import { rankHistory } from "@/lib/engine/history";
import { addressOf, allowed } from "@/lib/server/http";

export const runtime = "nodejs";

/** Four-week rank history of one thing on the map, read live from GenRank.com. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("thing") ?? "";
  // Only things on the map can be asked for, so this route cannot be used to spend the quota on anything else.
  if (!Object.hasOwn(getAtlas().data.things, id)) return fail(404, "UNKNOWN_THING");
  const api = getApi();
  if (!api) return fail(503, "NO_KEY");
  if (!allowed(addressOf(req.headers))) return fail(429, "TOO_MANY");
  try {
    const lines = rankHistory(await api.entityOverview(id));
    return NextResponse.json({ lines }, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } });
  } catch (e) {
    if (e instanceof GenRankError) return fail(e.status === 429 ? 429 : 502, e.code);
    console.error("[serendipity] history", e);
    return fail(500, "INTERNAL");
  }
}

const fail = (status: number, code: string) => NextResponse.json({ code }, { status, headers: { "Cache-Control": "no-store" } });
