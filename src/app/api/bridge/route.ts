import { z } from "zod";
import { getApi } from "@/lib/genrank";
import { findBridge } from "@/lib/engine/bridge";
import { errorResponse, guard, json } from "@/lib/server/http";

export const runtime = "nodejs";
export const maxDuration = 30;
const key = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const Q = z.object({ from: key, to: key }).refine((v) => v.from !== v.to);

export async function GET(req: Request) {
  try {
    guard(req, 4);
    const parsed = Q.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    const api = getApi();
    const res = await findBridge(api, parsed.data.from, parsed.data.to);
    return json({ ...res, mode: api.mode() });
  } catch (e) {
    return errorResponse(e);
  }
}
