/** What the server sends to the screen. Everything in a path was read from GenRank.com rankings. */

export type NodeKind = "category" | "entity";

export interface GNode {
  id: string; // "category:<field key>" | "entity:<GenRank entity id>"
  kind: NodeKind;
  key: string;
  label: string;
  /** page on GenRank.com with the same figures */
  url: string;
  /** address of this node inside Serendipity */
  href: string;
  /** fields: line colour, one per top-level area */
  color?: string;
  /** things: number of fields it is ranked in */
  fields?: number;
}

export interface ScoreParts {
  relevance: number;
  novelty: number;
  bridge: number;
  evidence: number;
  hub: number;
  total: number;
}

/** One crossing: a thing ranked in both fields. */
export interface Step {
  from: GNode;
  via: GNode;
  to: GNode;
  fromRank: number;
  fromAnswers: number;
  toRank: number;
  toAnswers: number;
}

export interface Discovery {
  target: GNode;
  /** node ids, field → thing → field → … */
  path: string[];
  steps: Step[];
  score: ScoreParts;
  /** three things of the last field to try; platforms and the bridge itself are left out */
  tryouts: Tryout[];
}

export interface Tryout {
  name: string;
  slug: string;
  url: string;
  why: string;
  action: { label: string; href: string };
}

export interface SeedCandidate {
  key: string;
  label: string;
  score: number;
  reason: string;
  /** set when the seed is a thing: the path starts with it */
  via?: string;
  /** things leading out of this field this week */
  exits: number;
}
