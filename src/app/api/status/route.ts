import { getApi } from "@/lib/genrank";
import { errorResponse, json } from "@/lib/server/http";

export const runtime = "nodejs";

/** Data mode, latest measured week and this instance's API usage (no secrets). */
export async function GET() {
  try {
    const api = getApi();
    const [runs, models] = await Promise.all([api.runs().catch(() => null), api.models().catch(() => null)]);
    const latest = runs?.runs.find((r) => r.status === "completed");
    const u = api.usage();
    return json(
      {
        mode: api.mode(),
        week: latest?.week_start ?? null,
        models: models?.models.map((m) => m.name) ?? [],
        usage: { calls: u.calls, cacheHits: u.cacheHits, deduped: u.deduped, retries: u.retries, errors: u.errors, rateLimit: u.rateLimit ?? null, quota: u.quota ?? null, stale: u.stale ?? null },
      },
      60,
    );
  } catch (e) {
    return errorResponse(e);
  }
}
