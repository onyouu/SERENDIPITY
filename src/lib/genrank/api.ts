import type { GenRankClient } from "./client";
import {
  CategoriesResponse,
  CategoryGraphResponse,
  CategoryQuestionsResponse,
  EntityOverviewResponse,
  EntitySearchResponse,
  ModelsResponse,
  RunsResponse,
} from "./schemas";

export const LANGUAGE = "ko" as const;

/** Facade over the routes Serendipity uses. Every call goes through cache, de-dup and the limiter. */
export function createApi(client: GenRankClient) {
  return {
    mode: () => client.mode,
    usage: () => client.usage,
    categories: () => client.get("/categories", { language: LANGUAGE, limit: 1000 }, CategoriesResponse),
    searchCategories: (q: string) =>
      client.get("/categories", { language: LANGUAGE, q: q.slice(0, 100), limit: 20 }, CategoriesResponse),
    categoryGraph: (key: string) =>
      client.get(
        `/categories/${encodeURIComponent(key)}/graph`,
        { language: LANGUAGE, nodes: 30, min_answers: 1, domains: 8 },
        CategoryGraphResponse,
      ),
    categoryQuestions: (key: string) =>
      client.get(`/categories/${encodeURIComponent(key)}/questions`, { language: LANGUAGE, limit: 12 }, CategoryQuestionsResponse),
    entityOverview: (id: string) =>
      client.get(`/entities/${encodeURIComponent(id)}/overview`, { language: LANGUAGE }, EntityOverviewResponse),
    searchEntities: (q: string) =>
      client.get("/entities/search", { language: LANGUAGE, q: q.slice(0, 100), limit: 8 }, EntitySearchResponse),
    models: () => client.get("/models", { language: LANGUAGE }, ModelsResponse),
    runs: () => client.get("/runs", { language: LANGUAGE, weeks: 2 }, RunsResponse),
  };
}

export type Api = ReturnType<typeof createApi>;
