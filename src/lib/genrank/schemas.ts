/**
 * Zod schemas for the subset of the GenRank.com read API v2 that Serendipity uses.
 * Source of truth: https://www.genrank.com/api/v2/docs.md (API version 2.11.2).
 *
 * Schemas are deliberately lenient (unknown keys pass through, most fields are
 * nullable) so that additive API changes never break exploration, while the
 * fields the engine depends on are still validated.
 */
import { z } from "zod";

const str = z.string();
const optStr = z.string().nullish();
const int = z.number();
const optInt = z.number().nullish();

export const CategoryRef = z.looseObject({
  key: str,
  name_ko: optStr,
  name_en: optStr,
  level: optInt,
  geo_mode: optStr,
});
export type CategoryRef = z.infer<typeof CategoryRef>;

export const Leader = z.looseObject({ id: str, slug: optStr, name: str, score: optInt });

export const Category = CategoryRef.extend({
  parent_key: optStr,
  questions: optInt,
  regional_questions: optInt,
  brands: optInt,
  leaders: z.array(Leader).nullish(),
  match: z.looseObject({ kind: str, score: optInt }).nullish(),
});
export type Category = z.infer<typeof Category>;

export const CategoriesResponse = z.looseObject({
  meta: z.unknown().optional(),
  total: optInt,
  categories: z.array(Category),
});
export type CategoriesResponse = z.infer<typeof CategoriesResponse>;

export const CategoryGraphResponse = z.looseObject({
  meta: z.unknown().optional(),
  category: CategoryRef,
  window: z.looseObject({ from_week: optStr, to_week: optStr, weeks: optInt }).nullish(),
  nodes: z.array(
    z.looseObject({ id: str, slug: optStr, name: str, rank: optInt, answers: optInt }),
  ),
  edges: z.array(
    z.looseObject({ a: str, b: str, answers: int, questions: optInt, surfaces: optInt }),
  ),
  sources: z
    .looseObject({
      domains: z.array(z.looseObject({ domain: str, type: optStr, answers: optInt })).nullish(),
      entities: z.array(z.looseObject({ id: str, name: optStr })).nullish(),
      links: z.array(z.looseObject({ domain: str, entity_id: str, answers: optInt })).nullish(),
    })
    .nullish(),
});
export type CategoryGraphResponse = z.infer<typeof CategoryGraphResponse>;

export const Question = z.looseObject({
  id: optStr,
  slug: str,
  text: str,
  intent: optStr,
  topic: optStr,
  status: optStr,
  weeks_measured: optInt,
});
export type Question = z.infer<typeof Question>;

export const CategoryQuestionsResponse = z.looseObject({
  meta: z.unknown().optional(),
  category: CategoryRef,
  questions: z.array(Question),
  total: optInt,
});
export type CategoryQuestionsResponse = z.infer<typeof CategoryQuestionsResponse>;

const ModelCell = z.looseObject({
  model_id: str,
  trials: optInt,
  mentions: optInt,
  mean_rank: optInt,
});

export const EntityOverviewResponse = z.looseObject({
  meta: z.unknown().optional(),
  entity: z.looseObject({
    id: str,
    slug: optStr,
    name: str,
    type: optStr,
    aliases: z.array(str).nullish(),
    website: optStr,
    description: optStr,
    categories: z.array(CategoryRef).nullish(),
    score_summary: z
      .looseObject({
        inclusion_rate_4w: optInt,
        trials_4w: optInt,
        mentions_4w: optInt,
        questions: optInt,
      })
      .nullish(),
  }),
  categories: z
    .array(
      CategoryRef.extend({
        rank: optInt,
        total: optInt,
        score: optInt,
        mentions_4w: optInt,
        questions: optInt,
      }),
    )
    .nullish(),
  questions: z
    .array(
      z.looseObject({
        slug: str,
        text: str,
        inclusion_rate_4w: optInt,
        mean_rank: optInt,
        models: z.array(ModelCell).nullish(),
      }),
    )
    .nullish(),
  co_mentions: z
    .array(
      z.looseObject({
        id: str,
        slug: optStr,
        name: str,
        answers: int,
        questions: optInt,
        surfaces: optInt,
      }),
    )
    .nullish(),
  sources: z
    .array(
      z.looseObject({
        domain: str,
        type: optStr,
        answers: optInt,
        questions: optInt,
        surfaces: optInt,
      }),
    )
    .nullish(),
  partial: z.array(str).nullish(),
});
export type EntityOverviewResponse = z.infer<typeof EntityOverviewResponse>;

export const EntitySearchResponse = z.looseObject({
  meta: z.unknown().optional(),
  entities: z.array(
    z.looseObject({
      id: str,
      slug: optStr,
      name: str,
      type: optStr,
      aliases: z.array(str).nullish(),
      categories: z.array(CategoryRef).nullish(),
      score_summary: z.looseObject({ mentions_4w: optInt, questions: optInt }).nullish(),
      match: z.looseObject({ kind: str, score: optInt }).nullish(),
    }),
  ),
});
export type EntitySearchResponse = z.infer<typeof EntitySearchResponse>;

export const ModelsResponse = z.looseObject({
  meta: z.unknown().optional(),
  models: z.array(
    z.looseObject({ model_id: str, name: str, provider: optStr, weight: optInt }),
  ),
});
export type ModelsResponse = z.infer<typeof ModelsResponse>;

export const RunsResponse = z.looseObject({
  meta: z.unknown().optional(),
  runs: z.array(
    z.looseObject({
      id: optStr,
      week_start: str,
      scope: optStr,
      status: str,
      questions_total: optInt,
      questions_completed: optInt,
      completed_at: optStr,
    }),
  ),
});
export type RunsResponse = z.infer<typeof RunsResponse>;

export const ApiError = z.looseObject({ error: str, code: str, retry_after_seconds: optInt });
