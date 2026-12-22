import { NextResponse } from "next/server";
import { getAtlas } from "@/lib/atlas";
import { getApi } from "@/lib/genrank";
import { askGenRank, findOnMap } from "@/lib/map/find";
import { addressOf, allowed } from "@/lib/server/http";

export const runtime = "nodejs";

/** Names on the map first. Only a finished query (ask=1) that finds nothing is worth a GenRank.com call. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 60);
  let found = findOnMap(getAtlas(), q);
  if (q.length > 1 && p.get("ask") && (found.near || (!found.stations.length && !found.lines.length)) && allowed(addressOf(req.headers))) {
    const api = getApi();
    const live = api && (await askGenRank(getAtlas(), api, q).catch(() => null));
    if (live && (live.stations.length || live.lines.length)) found = live;
  }
  return NextResponse.json(found, { headers: { "Cache-Control": "public, max-age=60, s-maxage=3600" } });
}
