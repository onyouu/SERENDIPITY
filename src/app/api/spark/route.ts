import { NextResponse } from "next/server";
import { z } from "zod";
import { getApi } from "@/lib/genrank";
import { spark } from "@/lib/engine/spark";
import { verifyPath } from "@/lib/engine/verify";
import { errorResponse, guard } from "@/lib/server/http";

export const runtime = "nodejs";
const Body = z.object({
  path: z.array(z.string().regex(/^(category|entity):[A-Za-z0-9_-]{1,120}$/)).min(3).max(8),
  seedText: z.string().max(200).optional(),
});

/** The client sends node ids only; every relation is re-read from the API before the card is written. */
export async function POST(req: Request) {
  try {
    guard(req, 1);
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    const api = getApi();
    const { steps, treeDistance } = await verifyPath(api, parsed.data.path);
    const card = await spark(api, { seedText: parsed.data.seedText, path: steps, treeDistance });
    // The seed text is used to phrase the card and is not stored or logged.
    return NextResponse.json({ card, path: parsed.data.path, mode: api.mode() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
