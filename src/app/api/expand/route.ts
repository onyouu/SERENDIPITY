import { z } from "zod";
import { getApi } from "@/lib/genrank";
import { expandNode } from "@/lib/engine/expand";
import { errorResponse, guard, json } from "@/lib/server/http";

export const runtime = "nodejs";
const Q = z.object({
  node: z.string().regex(/^(category|entity):[A-Za-z0-9_-]{1,120}$/),
  seeds: z.string().optional().transform((s) => (s ? s.split(",").slice(0, 2) : [])).pipe(z.array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/))),
});

export async function GET(req: Request) {
  try {
    guard(req, 1);
    const parsed = Q.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    const api = getApi();
    return json({ ...(await expandNode(api, parsed.data.node, parsed.data.seeds)), mode: api.mode() });
  } catch (e) {
    return errorResponse(e);
  }
}
