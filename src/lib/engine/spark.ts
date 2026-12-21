import type { Api } from "../genrank/api";
import { josa } from "./josa";
import { ideate } from "./ideate";
import { getTaxonomy } from "./seed";
import type { GEdge, GNode } from "./types";

export interface SparkInput {
  /** The user's own words. Used only to phrase the card; never stored or logged. */
  seedText?: string;
  path: Array<{ node: Pick<GNode, "id" | "kind" | "key" | "label">; edge?: Pick<GEdge, "type" | "evidence"> }>;
  treeDistance?: number;
  score?: { total: number; relevance: number; novelty: number; bridge: number; evidence: number };
}

export interface IdeaCard {
  id: string;
  title: string;
  fields: string[];
  /** Observed facts read from GenRank.com. */
  observed: {
    path: Array<{ label: string; kind: string }>;
    evidence: string[];
    questionsFrom: string[];
    questionsTo: string[];
    /** Measured questions whose answers name both ends of an entity–entity link. */
    linkQuestions: string[];
    /** For each link question: the AI services that named both entities in it. */
    linkDetails: Array<{ question: string; a: string; b: string; models: string[] }>;
    /** Latest completed measurement week and the measured AI services. */
    week: string | null;
    panel: string[];
    source: string;
  };
  /** Serendipity's creative interpretation: generated from templates, not verified. */
  interpretation: {
    idea: string;
    problem: string;
    users: string;
    useCases: string[];
    whyInteresting: string;
    nextQuestions: string[];
  };
  sample: boolean;
}

function h(s: string) {
  let x = 0;
  for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0;
  return x;
}

export function evidenceSentence(a: string, b: string, edge: Pick<GEdge, "type" | "evidence">, bIsCategory: boolean): string {
  const e = edge.evidence;
  if (edge.type === "CO_MENTIONED_WITH") {
    return `${josa(a, "과/와")} ${josa(b, "은/는")} AI 답변 ${e.answers ?? "?"}건에서 함께 언급되었습니다${e.surfaces ? ` (AI 서비스 ${e.surfaces}곳, 질문 ${e.questions ?? "?"}개)` : ""}.`;
  }
  if (edge.type === "RANKED_IN") {
    const [ent, cat] = bIsCategory ? [a, b] : [b, a];
    const n = e.mentions ?? e.answers;
    return `${josa(ent, "은/는")} '${cat}' 분야 AI 답변에서 ${n ?? "?"}회 언급되었습니다${e.rank ? ` (순위 ${e.rank}${e.total ? `/${e.total}` : ""})` : ""}.`;
  }
  return `${a} — ${b}`;
}

/**
 * Spark: turn a verified path into an idea card.
 * Observed facts (path, counts, real measured questions of both fields) are kept apart from the
 * interpretation, which is written from templates. No external LLM is called.
 * Calls: 2 (questions of the start and end fields, usually cached).
 */
export async function spark(api: Api, input: SparkInput): Promise<IdeaCard> {
  const steps = input.path;
  if (steps.length < 3) throw new Error("PATH_TOO_SHORT");
  const start = steps[0].node;
  const end = steps[steps.length - 1].node;
  if (start.kind !== "category" || end.kind !== "category") throw new Error("PATH_ENDS_MUST_BE_FIELDS");
  const pivots = steps.slice(1, -1).map((s) => s.node).filter((n) => n.kind === "entity");

  const [qa, qb] = await Promise.all([
    api.categoryQuestions(start.key).catch(() => null),
    api.categoryQuestions(end.key).catch(() => null),
  ]);
  const questionsFrom = (qa?.questions ?? []).filter((q) => q.status !== "retired").map((q) => q.text).slice(0, 3);
  const questionsTo = (qb?.questions ?? []).filter((q) => q.status !== "retired").map((q) => q.text).slice(0, 3);

  // Questions where a co-mention link shows up: both entities list the question among their top
  // questions. Per-model cells tell which AI services named both of them for that question.
  const [modelsRes, runsRes] = await Promise.all([api.models().catch(() => null), api.runs().catch(() => null)]);
  const modelName = new Map((modelsRes?.models ?? []).map((m) => [m.model_id, m.name]));
  const linkQuestions: string[] = [];
  const linkDetails: IdeaCard["observed"]["linkDetails"] = [];
  for (let i = 1; i < steps.length; i++) {
    const a = steps[i - 1].node;
    const b = steps[i].node;
    if (a.kind !== "entity" || b.kind !== "entity") continue;
    const [oa, ob] = await Promise.all([api.entityOverview(a.key).catch(() => null), api.entityOverview(b.key).catch(() => null)]);
    const qb = new Map((ob?.questions ?? []).map((q) => [q.slug, q]));
    for (const q of oa?.questions ?? []) {
      const other = qb.get(q.slug);
      if (!other || linkQuestions.includes(q.text)) continue;
      linkQuestions.push(q.text);
      const named = (cells: typeof q.models) => new Set((cells ?? []).filter((c) => (c.mentions ?? 0) > 0).map((c) => c.model_id));
      const na = named(q.models);
      const both = [...named(other.models)].filter((m) => na.has(m)).map((m) => modelName.get(m) ?? m);
      linkDetails.push({ question: q.text, a: a.label, b: b.label, models: both });
    }
  }

  const evidence: string[] = [];
  for (let i = 1; i < steps.length; i++) {
    const edge = steps[i].edge;
    if (!edge) continue;
    evidence.push(evidenceSentence(steps[i - 1].node.label, steps[i].node.label, edge, steps[i].node.kind === "category"));
  }
  const coAnswers = steps.reduce((n, s) => n + (s.edge?.type === "CO_MENTIONED_WITH" ? s.edge.evidence.answers ?? 0 : 0), 0);

  const A = start.label;
  const B = end.label;
  const seed = input.seedText?.trim().slice(0, 80);
  const key = steps.map((s) => s.node.id).join(">");
  const v = h(key);
  const tax = await getTaxonomy(api).catch(() => null);
  const topKeyB = tax?.topOf(end.key);
  const { title, idea, problem, users, useCases, whyInteresting, nextQuestions } = ideate({
    A,
    B,
    pivots: pivots.map((p) => p.label),
    topKeyB,
    topLabelB: topKeyB ? tax?.get(topKeyB)?.name : undefined,
    seed,
    questionsFrom,
    questionsTo,
    linkQuestions,
    coAnswers,
    treeDistance: input.treeDistance,
    variant: v,
  });

  return {
    id: v.toString(36),
    title,
    fields: [A, ...pivots.map((p) => p.label), B],
    observed: {
      path: steps.map((s) => ({ label: s.node.label, kind: s.node.kind })),
      evidence,
      questionsFrom,
      questionsTo,
      linkQuestions: linkQuestions.slice(0, 3),
      linkDetails: linkDetails.slice(0, 3),
      week: runsRes?.runs.find((r) => r.status === "completed")?.week_start ?? null,
      panel: (modelsRes?.models ?? []).map((m) => m.name),
      source: "GenRank.com",
    },
    interpretation: { idea, problem, users, useCases, whyInteresting, nextQuestions },
    sample: api.mode() === "sample",
  };
}
