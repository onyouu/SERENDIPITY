/** Shape of data/atlas.json. Tuples keep the file small; names are explained once here. */

/** [GenRank entity id, slug of its GenRank page, name, rank in the field, AI answers naming it in 4 weeks] */
export type TopRow = [id: string, slug: string, name: string, rank: number, answers: number];
/** [slug, name, AI answers that name both in 4 weeks] */
export type NearRow = [slug: string, name: string, answers: number];

export interface AtlasField {
  ko: string;
  parent: string | null;
  level: number;
  /** Fields that were read have their best known things; ancestors in the tree have none. */
  top?: TopRow[];
}

export interface AtlasThing {
  name: string;
  slug: string;
  /** field key → [rank, answers]; always two or more fields */
  in: Record<string, [rank: number, answers: number]>;
  /** field key → what is named with it most often in that field's answers */
  near: Record<string, NearRow[]>;
}

export interface AtlasData {
  /** Sunday the measured week starts on (KST) */
  week: string;
  window: { from: string; to: string };
  previousWeek: string | null;
  models: string[];
  fields: Record<string, AtlasField>;
  things: Record<string, AtlasThing>;
  /** crossings that the previous week's atlas did not have: [thing id, field key] */
  fresh: Array<[thing: string, field: string]>;
}
