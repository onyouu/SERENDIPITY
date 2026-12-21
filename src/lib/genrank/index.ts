import "server-only";
import { GenRankClient, httpTransport } from "./client";
import { sampleTransport } from "./mock";
import { createApi, type Api } from "./api";

let api: Api | null = null;

/** Live client when GENRANK_API_KEY is set; otherwise the labelled sample transport. */
export function getApi(): Api {
  if (api) return api;
  const key = process.env.GENRANK_API_KEY?.trim();
  const client = key
    ? new GenRankClient({ transport: httpTransport(key), mode: "live" })
    : new GenRankClient({ transport: sampleTransport, mode: "sample" });
  api = createApi(client);
  return api;
}
