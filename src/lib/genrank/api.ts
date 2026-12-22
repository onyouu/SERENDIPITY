import type { GenRankClient } from "./client";
import {
  CategoriesResponse,
  CategoryGraphResponse,
  EntityOverviewResponse,
  EntitySearchResponse,
  ModelsResponse,
  RunsResponse,
} from "./schemas";

export const LANGUAGE = "ko" as const;

/** Facade over the routes Serendipity uses. Every call goes through cache, de-dup and the limiter. */
export function createApi(client: GenRankClient) {
  return {
    usage: () => client.usage,
    categories: () => client.get("/categories", { language: LANGUAGE, limit: 1000 }, CategoriesResponse),
    /** The widest view of a field: its 100 best ranked things and who is named with whom. */
    fieldNetwork: (key: string) =>
      client.get(`/categories/${encodeURIComponent(key)}/graph`, { language: LANGUAGE, nodes: 100, min_answers: 2, domains: 5 }, CategoryGraphResponse),
    entityOverview: (id: string) =>
      client.get(`/entities/${encodeURIComponent(id)}/overview`, { language: LANGUAGE }, EntityOverviewResponse),
    searchEntities: (q: string) =>
      client.get("/entities/search", { language: LANGUAGE, q: q.slice(0, 100), limit: 8 }, EntitySearchResponse),
    models: () => client.get("/models", { language: LANGUAGE }, ModelsResponse),
    runs: () => client.get("/runs", { language: LANGUAGE, weeks: 2 }, RunsResponse),
  };
}

export type Api = ReturnType<typeof createApi>;
