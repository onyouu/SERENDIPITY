import { z } from "zod";
import { getApi } from "@/lib/genrank";
import { matchSeed } from "@/lib/engine/seed";
import { errorResponse, guard, json } from "@/lib/server/http";

export const runtime = "nodejs";
const Q = z.object({ q: z.string().trim().min(2).max(200) });

export async function GET(req: Request) {
  try {
    guard(req, 1);
    const parsed = Q.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    const api = getApi();
    const res = await matchSeed(api, parsed.data.q);
    return json({ ...res, mode: api.mode() });
  } catch (e) {
    return errorResponse(e);
  }
}
