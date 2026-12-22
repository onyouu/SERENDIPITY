/** Shape of data/atlas.json. Tuples keep the file small; names are explained once here. */

/** [slug, name, AI answers that name both in 4 weeks] */
export type NearRow = [slug: string, name: string, answers: number];

export interface AtlasField {
  ko: string;
  parent: string | null;
  level: number;
  /** Ids of its best known things. Missing on groups, and on fields whose ranking was not read ahead. */
  top?: string[];
}

export interface AtlasThing {
  name: string;
  slug: string;
  /** field key → [rank, answers] */
  in: Record<string, [rank: number, answers: number]>;
  /** field key → what comes in pairs with it in that field's answers (co-mentions, by cosine) */
  near: Record<string, NearRow[]>;
}

export interface AtlasData {
  /** Sunday the measured week starts on (KST) */
  week: string;
  window: { from: string; to: string };
  models: string[];
  /** Fields the weekly run did not get to, so that the next run knows it is not finished */
  left?: number;
  fields: Record<string, AtlasField>;
  things: Record<string, AtlasThing>;
}
