import { z } from "zod";
import { getApi } from "@/lib/genrank";
import { wander } from "@/lib/engine/wander";
import { errorResponse, guard, json } from "@/lib/server/http";

export const runtime = "nodejs";
export const maxDuration = 30;
const key = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const Q = z.object({
  seeds: z.string().transform((s) => s.split(",").filter(Boolean)).pipe(z.array(key).min(1).max(2)),
  w: z.coerce.number().min(0).max(1).default(0.5),
  seen: z.string().optional().transform((s) => (s ? s.split(",").filter(Boolean).slice(0, 40) : [])).pipe(z.array(key)),
});

export async function GET(req: Request) {
  try {
    guard(req, 3);
    const parsed = Q.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    const api = getApi();
    const res = await wander(api, { seeds: parsed.data.seeds, wander: parsed.data.w, seen: parsed.data.seen });
    return json({ ...res, mode: api.mode() });
  } catch (e) {
    return errorResponse(e);
  }
}
