import "server-only";
import { createApi, type Api } from "./api";
import { GenRankClient, httpTransport } from "./client";

let api: Api | null = null;

/**
 * Live client for the two things the weekly atlas does not hold: names it does not know and the
 * four-week rank history. Without GENRANK_API_KEY it is null, and every route still works.
 */
export function getApi(): Api | null {
  const key = process.env.GENRANK_API_KEY?.trim();
  if (!key) return null;
  return (api ??= createApi(new GenRankClient({ transport: httpTransport(key), maxRetries: 1, maxWaitMs: 4000 })));
}
