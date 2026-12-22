/** A field that free text may mean. */
export interface SeedCandidate {
  key: string;
  label: string;
  score: number;
  reason: string;
  /** set when the text names a thing: the field was found through it */
  via?: string;
  /** things leading out of this field this week */
  exits: number;
}
