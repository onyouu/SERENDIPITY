/** Heterogeneous knowledge graph built from GenRank.com API responses. */

export type NodeKind = "category" | "entity" | "question" | "source";

export type EdgeType =
  | "RANKED_IN" // entity is ranked in a category (observed: /categories/{key}/graph nodes, /entities/{id}/overview categories)
  | "CO_MENTIONED_WITH" // two entities named in the same AI answers (observed: graph edges, overview co_mentions)
  | "CITED_FOR" // a source domain cited by answers about an entity / category (observed)
  | "ASKED_IN" // a measured question belongs to a category (observed)
  | "CHILD_OF"; // category taxonomy (observed: parent_key); never used to carry relevance

export interface Evidence {
  /** API route the relation was read from, e.g. "/categories/{key}/graph". */
  endpoint: string;
  /** Observation window, e.g. "2026-11-22 ~ 2026-12-13 (4주)". */
  window?: string;
  answers?: number;
  questions?: number;
  surfaces?: number;
  mentions?: number;
  rank?: number;
  total?: number;
  /** true = read directly from the API. false = derived by Serendipity. */
  observed: boolean;
  note?: string;
}

export interface GNode {
  id: string; // "<kind>:<key>"
  kind: NodeKind;
  key: string;
  label: string;
  /** category: tree level; entity: unknown */
  level?: number;
  /** category key of the top-level ancestor (categories) */
  top?: string;
  /** entity: total mentions seen (popularity proxy) */
  mentions?: number;
  /** entity: categories it is ranked in (keys), once expanded */
  categories?: string[];
  expanded?: boolean;
  domainType?: string;
  text?: string;
  /** category: taxonomy distance from the current seed, 0..1 (for drawing rings) */
  novelty?: number;
}

export interface TopField {
  key: string;
  label: string;
}

export interface GEdge {
  id: string;
  type: EdgeType;
  source: string;
  target: string;
  /** Strength in (0, 1], derived from observed counts. */
  weight: number;
  evidence: Evidence;
}

export interface Fragment {
  nodes: GNode[];
  edges: GEdge[];
}

export interface ScoreParts {
  relevance: number;
  novelty: number;
  bridge: number;
  evidence: number;
  hub: number;
  total: number;
}

export interface PathStep {
  node: GNode;
  /** Edge from the previous step to this node (undefined for the first step). */
  edge?: GEdge;
}

export interface Discovery {
  target: GNode;
  path: PathStep[];
  score: ScoreParts;
  treeDistance: number;
  why: string;
}

export interface SeedCandidate {
  key: string;
  label: string;
  level: number;
  top?: string;
  score: number;
  reasons: Array<{ kind: "name" | "question" | "entity" | "lexical"; detail: string }>;
}
