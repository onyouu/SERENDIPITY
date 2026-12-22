/** Shape of data/atlas.json. Tuples keep the file small; names are explained once here. */

/** [slug, name, AI answers that name both in 4 weeks] */
export type NearRow = [slug: string, name: string, answers: number];

export interface AtlasField {
  ko: string;
  parent: string | null;
  level: number;
  /** Fields that were read have the ids of their best known things; ancestors in the tree have none. */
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
  fields: Record<string, AtlasField>;
  things: Record<string, AtlasThing>;
}
