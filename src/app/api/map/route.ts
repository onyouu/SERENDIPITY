import { NextResponse } from "next/server";
import { getView } from "@/lib/map";

/** One view of the map: only the lines and stations that this zoom level shows. */
export function GET(req: Request) {
  const view = getView((new URL(req.url).searchParams.get("at") ?? "").slice(0, 2000));
  if (!view) return NextResponse.json({ code: "NO_SUCH_PLACE" }, { status: 404 });
  return NextResponse.json(view, { headers: { "Cache-Control": "public, max-age=300, s-maxage=1800" } });
}
