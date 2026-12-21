import type { Api } from "../genrank/api";
import { josa } from "./josa";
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
  const p1 = pivots[0]?.label ?? "연결 고리";
  const pk = pivots[pivots.length - 1]?.label ?? p1;

  const [qa, qb] = await Promise.all([
    api.categoryQuestions(start.key).catch(() => null),
    api.categoryQuestions(end.key).catch(() => null),
  ]);
  const questionsFrom = (qa?.questions ?? []).filter((q) => q.status !== "retired").map((q) => q.text).slice(0, 3);
  const questionsTo = (qb?.questions ?? []).filter((q) => q.status !== "retired").map((q) => q.text).slice(0, 3);

  // Questions where a co-mention link shows up: both entities list the question among their top questions.
  const linkQuestions: string[] = [];
  for (let i = 1; i < steps.length; i++) {
    const a = steps[i - 1].node;
    const b = steps[i].node;
    if (a.kind !== "entity" || b.kind !== "entity") continue;
    const [oa, ob] = await Promise.all([api.entityOverview(a.key).catch(() => null), api.entityOverview(b.key).catch(() => null)]);
    const qb = new Set((ob?.questions ?? []).map((q) => q.slug));
    for (const q of oa?.questions ?? []) if (qb.has(q.slug) && !linkQuestions.includes(q.text)) linkQuestions.push(q.text);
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
  const titles = [`${B}의 문법으로 다시 짠 ${A}`, `${A} × ${B}: ${pk}에서 빌려 온 아이디어`, `${pk}처럼 작동하는 ${A}`];
  const title = titles[v % titles.length];
  const qA = questionsFrom[0];
  const qB = questionsTo[0];

  const idea = `'${A}'에서 출발해 ${josa(p1, "을/를")} 거쳐 '${B}'에 닿았습니다. ${B} 쪽에서 ${josa(pk, "이/가")} 사람들에게 주는 경험을 ${A}의 맥락으로 옮겨 오면${seed ? `, "${seed}"라는 목표에` : ""} 지금까지와 다른 형태의 답이 될 수 있습니다.`;
  const problem = qA
    ? `AI에게 "${qA}"라고 묻는 사람들은 대개 익숙한 ${A} 안에서만 답을 받습니다. 같은 사람에게 ${B} 쪽 경험이 답이 될 가능성은 아직 탐색되지 않았습니다.`
    : `${A}에 대한 답은 대개 같은 분야 안에서 맴돕니다. ${B} 쪽 경험이 답이 될 가능성은 아직 탐색되지 않았습니다.`;
  const users = qA && qB ? `"${qA}"라고 묻는 사람 중, "${qB}"에도 관심이 생길 만한 사람` : `${josa(A, "을/를")} 찾는 사람 중 ${B}에도 열려 있는 사람`;
  const useCases = [
    `${A}의 이용 흐름 안에 ${pk} 같은 ${B} 요소를 하나 넣어 보는 작은 실험`,
    `${josa(B, "을/를")} 즐기는 사람을 ${josa(A, "으로/로")} 데려오는 반대 방향의 연결`,
    `${josa(p1, "을/를")} 매개로 두 분야를 함께 소개하는 큐레이션이나 콘텐츠`,
  ];
  const dist = input.treeDistance;
  const whyInteresting = [
    `${dist !== undefined ? `분류 체계에서 ${dist}단계 떨어진 ` : ""}두 분야가 ${josa(pivots.map((p) => p.label).join(" → "), "을/를")} 거치는 관측된 관계로 이어집니다${coAnswers ? ` (함께 언급된 AI 답변 합계 ${coAnswers}건)` : ""}.`,
    linkQuestions[0] ? `연결은 "${linkQuestions[0]}"라는 질문의 답에서 관측되었습니다.` : "",
    "함께 언급되었다는 사실은 기능이 비슷하거나 인과관계가 있다는 뜻이 아니므로, 연결이 왜 생겼는지가 탐구의 출발점입니다.",
  ]
    .filter(Boolean)
    .join(" ");
  const nextQuestions = [
    qA && qB ? `"${qB}"에 대한 답이 "${qA}"에 대한 답도 될 수 있다면?` : `${B}의 방식이 ${A}에서도 통할까?`,
    `${josa(pk, "이/가")} 주는 것 중 지금의 ${A}에 없는 것은 무엇일까?`,
    `${josa(p1, "과/와")} ${josa(B, "을/를")} 함께 찾는 사람은 어떤 상황에 있을까?`,
  ];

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
      source: "GenRank.com",
    },
    interpretation: { idea, problem, users, useCases, whyInteresting, nextQuestions },
    sample: api.mode() === "sample",
  };
}
