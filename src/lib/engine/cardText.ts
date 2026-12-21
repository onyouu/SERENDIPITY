import { josa } from "./josa";
import type { IdeaCard } from "./spark";

/** Plain Markdown version of an idea card, for pasting into a planning doc. Facts and interpretation stay apart. */
export function cardToMarkdown(card: IdeaCard, url?: string): string {
  const o = card.observed;
  const i = card.interpretation;
  const lines = [
    `# ${card.title}`,
    "",
    `경로: ${o.path.map((p) => p.label).join(" → ")}`,
    "",
    "## 관측된 사실 (GenRank.com)",
    ...o.evidence.map((e) => `- ${e}`),
    ...o.linkDetails.map((d) => `- 측정 질문 "${d.question}": ${d.models.length ? `${josa(d.models.join(", "), "이/가")} 두 대상을 모두 언급` : "두 대상을 모두 언급한 AI 서비스 없음"}`),
    "",
    "## 창의적 해석 (Serendipity의 제안, 검증된 사실 아님)",
    i.idea,
    "",
    `- 해결하려는 문제: ${i.problem}`,
    `- 예상 사용자: ${i.users}`,
    `- 이 연결이 흥미로운 이유: ${i.whyInteresting}`,
    "",
    "### 활용 사례",
    ...i.useCases.map((u) => `- ${u}`),
    "",
    "### 더 물어볼 질문",
    ...i.nextQuestions.map((q) => `- ${q}`),
    "",
    `출처: GenRank.com${o.week ? ` (${o.week} 주 측정)` : ""}${card.sample ? " · 샘플 데이터" : ""}${url ? ` · ${url}` : ""}`,
  ];
  return lines.join("\n");
}
