import { josa } from "./josa";

/**
 * Creative interpretation of a verified path. Template based, deterministic, no LLM.
 *
 * Two things shape the text:
 *  - the lens: what kind of field the path lands in (a field of people lends a way of working,
 *    a field of places lends a spatial experience, a field of concepts lends a principle …),
 *    chosen from the top-level category of the destination;
 *  - the shape: one pivot that ranks in both fields ("an existing bridge") or a chain of
 *    entities mentioned together ("two worlds that meet in the same answers").
 * Measured questions are used as the problem statement whenever they exist.
 */

export interface Lens {
  /** what we borrow from the destination field */
  noun: string;
  /** one concrete experiment that fits this kind of field */
  experiment: (pk: string, p1: string, A: string) => string;
}

const LENSES: Record<string, Lens> = {
  software: { noun: "작동 방식", experiment: (pk, p1) => `${p1} 흐름에 ${pk}의 핵심 기능 하나만 붙인 작은 프로토타입을 일주일 써 보기` },
  "digital-assets": { noun: "소유와 교환 방식", experiment: (pk, _p1, A) => `${A}의 성취나 기록을 ${pk}처럼 모으고 주고받게 만드는 실험` },
  services: { noun: "서비스 방식", experiment: (pk, _p1, A) => `${pk}의 이용 절차를 ${A}에 그대로 옮긴 하루짜리 시범 운영` },
  products: { noun: "쓰임새", experiment: (pk, _p1, A) => `${josa(pk, "을/를")} ${A}의 도구로 바꿔 쓰는 사용법 카드 만들기` },
  content: { noun: "콘텐츠 형식", experiment: (pk, _p1, A) => `${A}의 내용을 ${pk}의 형식으로 만든 짧은 시리즈 하나 발행하기` },
  people: { noun: "작업 방식", experiment: (pk, _p1, A) => `${pk}의 작업 습관을 ${A}의 일주일 루틴으로 옮긴 챌린지` },
  places: { noun: "공간 경험", experiment: (pk, _p1, A) => `${pk}에서 사람들이 머무는 방식을 ${A}의 공간이나 화면 배치로 옮겨 보기` },
  orgs: { noun: "운영 방식", experiment: (pk, _p1, A) => `${pk}의 운영 원칙 하나를 ${A} 모임이나 팀에 적용해 보기` },
  events: { noun: "경험의 형식", experiment: (pk, _p1, A) => `${josa(A, "을/를")} ${pk}처럼 정해진 날에 함께 겪는 행사로 열어 보기` },
  nature: { noun: "자연의 원리", experiment: (pk, _p1, A) => `${pk}에서 관찰되는 원리를 ${A}의 설계 규칙 하나로 바꿔 보기` },
  concepts: { noun: "원리", experiment: (pk, _p1, A) => `${pk}의 원리를 ${A}의 한 단계에 적용하고 전후를 비교하기` },
  activities: { noun: "실천 방식", experiment: (pk, _p1, A) => `${pk}의 순서와 리듬을 ${A}에 그대로 빌려 와 열흘간 해 보기` },
};
const DEFAULT_LENS: Lens = { noun: "방식", experiment: (pk, p1) => `${p1} 경험에 ${pk}의 방식 하나를 덧붙인 작은 실험` };

/** Pick a lens from a top-level category key or its Korean label. */
export function lensFor(topKey: string | undefined, topLabel = ""): Lens {
  if (topKey && LENSES[topKey]) return LENSES[topKey];
  const l = topLabel;
  if (/소프트웨어|앱|디지털 제품/.test(l)) return LENSES.software;
  if (/가상 자산|디지털 자산/.test(l)) return LENSES["digital-assets"];
  if (/서비스/.test(l)) return LENSES.services;
  if (/제품|상품/.test(l)) return LENSES.products;
  if (/콘텐츠|미디어/.test(l)) return LENSES.content;
  if (/인물|사람/.test(l)) return LENSES.people;
  if (/장소|위치/.test(l)) return LENSES.places;
  if (/조직|기관|단체/.test(l)) return LENSES.orgs;
  if (/이벤트|행사|경험/.test(l)) return LENSES.events;
  if (/자연|동물/.test(l)) return LENSES.nature;
  if (/개념|지식/.test(l)) return LENSES.concepts;
  if (/활동|실천/.test(l)) return LENSES.activities;
  return DEFAULT_LENS;
}

/** What the user is making, guessed from their own sentence (falls back to "아이디어"). */
export function artifactOf(seed?: string): string {
  if (!seed) return "아이디어";
  for (const [re, w] of [
    [/앱|어플/, "앱"],
    [/서비스|플랫폼/, "서비스"],
    [/게임/, "게임"],
    [/콘텐츠|영상|유튜브|책/, "콘텐츠"],
    [/가게|매장|카페|공간/, "공간"],
    [/연구|탐구|논문/, "탐구"],
    [/수업|교육|강의/, "수업"],
    [/제품|물건/, "제품"],
  ] as const) {
    if (re.test(seed)) return w;
  }
  return "프로젝트";
}

export interface IdeateInput {
  A: string;
  B: string;
  /** entity labels along the path, in order */
  pivots: string[];
  topKeyB?: string;
  topLabelB?: string;
  seed?: string;
  questionsFrom: string[];
  questionsTo: string[];
  linkQuestions: string[];
  coAnswers: number;
  treeDistance?: number;
  variant: number;
}

export function ideate(x: IdeateInput) {
  const { A, B, seed } = x;
  const p1 = x.pivots[0] ?? "연결 고리";
  const pk = x.pivots[x.pivots.length - 1] ?? p1;
  const single = x.pivots.length === 1;
  const lens = lensFor(x.topKeyB, x.topLabelB);
  const thing = artifactOf(seed);
  const qA = x.questionsFrom[0];
  const qB = x.questionsTo[0];
  const lq = x.linkQuestions[0];

  const titles = single
    ? [`${pk}, ${josa(A, "과/와")} ${B} 사이에 이미 놓인 다리`, `${A}에 ${B}의 ${lens.noun} 더하기`, `${B}에서 ${josa(pk, "을/를")} 쓰는 방식으로 다시 본 ${A}`]
    : [`${pk}의 ${josa(lens.noun, "을/를")} 빌린 ${A}`, `${A}에 ${B}의 ${lens.noun} 더하기`, `${josa(p1, "과/와")} ${josa(pk, "이/가")} 만나는 ${thing}`];
  const title = titles[x.variant % titles.length];

  const idea = single
    ? `${josa(pk, "은/는")} '${A}'${josa(A, "과/와").slice(A.length)} '${B}' 두 분야의 AI 답변에 모두 오릅니다. 같은 대상이 두 세계에서 쓰이고 있다는 뜻입니다. '${B}' 분야에서 ${josa(pk, "이/가")} 쓰이는 방식, 곧 ${B}의 ${josa(lens.noun, "을/를")} ${A}의 맥락으로 가져와${seed ? ` "${seed}"에 답하는` : ""} ${josa(thing, "을/를")} 설계해 볼 수 있습니다.`
    : `${A} 쪽의 ${josa(p1, "과/와")} ${B} 쪽의 ${josa(pk, "이/가")} 같은 AI 답변에 함께 오릅니다. ${josa(p1, "을/를")} 찾는 사람이 이미 ${pk}에도 닿아 있다는 신호입니다. ${josa(p1, "이/가")} 하는 일에 ${pk}의 ${josa(lens.noun, "을/를")} 더한${seed ? `, "${seed}"를 위한` : ""} ${josa(thing, "을/를")} 생각해 볼 수 있습니다.`;

  const problem = lq
    ? `사람들이 AI에게 "${lq}"라고 물으면 ${josa(p1, "과/와")} ${josa(pk, "이/가")} 모두 답에 오릅니다. 같은 필요가 ${josa(A, "과/와")} ${B}에 걸쳐 있는데, 지금의 답은 각 분야 안에서 따로 나옵니다.`
    : qA
      ? `AI에게 "${qA}"라고 묻는 사람은 대개 ${A} 안의 답만 받습니다. ${B} 쪽의 ${josa(lens.noun, "이/가")} 같은 필요를 채울 수 있는지는 아직 탐색되지 않았습니다.`
      : `${A}에 대한 답은 대개 같은 분야 안에서 맴돕니다. ${B} 쪽의 ${josa(lens.noun, "이/가")} 답이 될 수 있는지는 아직 탐색되지 않았습니다.`;

  const users =
    qA && qB
      ? `AI에게 "${qA}"라고 묻는 사람 가운데 "${qB}"라는 질문에도 끌릴 만한 사람`
      : `${josa(A, "을/를")} 찾지만 ${B}에도 열려 있는 사람`;

  const useCases = [
    single ? `${B} 쪽에서 ${josa(pk, "을/를")} 쓰는 장면을 세 가지 모아 ${A}의 기능 하나로 옮겨 보기` : lens.experiment(pk, p1, A),
    lq || qA
      ? `"${lq ?? qA}"라고 묻는 사람에게 ${josa(A, "과/와")} ${B}의 답을 나란히 보여 주는 안내서`
      : `${josa(A, "과/와")} ${B}의 답을 나란히 보여 주는 안내서`,
    single
      ? `${josa(pk, "을/를")} 이미 아는 ${B} 쪽 사람들에게 ${josa(A, "을/를")} 소개해 반대 방향의 수요도 확인하기`
      : `${josa(p1, "과/와")} ${josa(pk, "을/를")} 둘 다 쓰는 사람 다섯 명을 만나 함께 쓰는 이유를 물어보기`,
  ];

  const dist = x.treeDistance;
  const whyInteresting = [
    `${dist !== undefined ? `분류 체계에서 ${dist}단계 떨어진 ` : ""}두 분야가 ${josa(x.pivots.join(" → "), "을/를")} 거치는 관측된 관계로 이어집니다${x.coAnswers ? ` (함께 언급된 AI 답변 합계 ${x.coAnswers}건)` : ""}.`,
    lq ? `두 대상은 "${lq}"라는 실제 측정 질문의 답에 모두 자주 오릅니다.` : "",
    "함께 언급되었다는 사실은 기능이 비슷하거나 인과관계가 있다는 뜻이 아닙니다. 왜 함께 언급되는지가 아이디어의 출발점입니다.",
  ]
    .filter(Boolean)
    .join(" ");

  const nextQuestions = [
    `${josa(pk, "이/가")} '${B}' 분야에서 꼽히는 이유 가운데 지금의 ${A}에 없는 것은 무엇일까?`,
    qA && qB ? `"${qB}"의 답이 "${qA}"의 답도 될 수 있다면, 무엇이 달라져야 할까?` : `${B}의 ${josa(lens.noun, "이/가")} ${A}에서도 통할까?`,
    single
      ? `${josa(pk, "을/를")} 두 분야에서 쓰는 사람은 같은 사람일까, 다른 사람일까?`
      : `${josa(p1, "과/와")} ${josa(pk, "이/가")} 함께 언급되는 이유는 무엇일까?`,
  ];

  return { title, idea, problem, users, useCases, whyInteresting, nextQuestions };
}
