import { describe, expect, it } from "vitest";
import { artifactOf, ideate, lensFor } from "@/lib/engine/ideate";

const base = {
  A: "학습 이론 및 공부법",
  B: "생산성 및 노트 앱",
  pivots: ["포모도로 기법", "엔델"],
  topKeyB: "software",
  seed: "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어",
  questionsFrom: ["혼자 공부할 때 효과적인 공부법 알려줘"],
  questionsTo: ["생산성 앱 추천해 줘"],
  linkQuestions: ["집중력 높이는 앱 추천해 줘"],
  coAnswers: 9,
  treeDistance: 4,
  variant: 0,
};

describe("ideate", () => {
  it("picks a lens from the destination's top-level field", () => {
    expect(lensFor("people").noun).toBe("작업 방식");
    expect(lensFor(undefined, "장소 및 위치").noun).toBe("공간 경험");
    expect(lensFor("unknown-top", "???").noun).toBe("방식");
  });

  it("guesses what the user is making from their sentence", () => {
    expect(artifactOf("공부 앱을 만들고 싶어")).toBe("앱");
    expect(artifactOf("새로운 여행 서비스")).toBe("서비스");
    expect(artifactOf(undefined)).toBe("아이디어");
  });

  it("uses the measured link question as the problem when there is one", () => {
    const r = ideate(base);
    expect(r.problem).toContain("집중력 높이는 앱 추천해 줘");
    expect(r.whyInteresting).toContain("인과관계");
  });

  it("writes a different idea for a single shared pivot than for a chain", () => {
    const chain = ideate(base);
    const single = ideate({ ...base, pivots: ["엔델"], linkQuestions: [] });
    expect(single.idea).toContain("두 분야의 AI 답변에 모두 오릅니다");
    expect(chain.idea).toContain("같은 AI 답변에 함께 오릅니다");
  });

  it("never leaves an unresolved particle like 을(를) and picks particles by batchim", () => {
    for (let v = 0; v < 3; v++) {
      for (const pivots of [["포모도로 기법", "엔델"], ["수노"], ["간격 반복", "듀오링고"]]) {
        const r = ideate({ ...base, pivots, variant: v });
        const text = [r.title, r.idea, r.problem, r.users, ...r.useCases, r.whyInteresting, ...r.nextQuestions].join(" ");
        expect(text).not.toMatch(/\((을|를|이|가|은|는|과|와)\)/);
        expect(text).not.toMatch(/엔델가|수노이 |듀오링고을|포모도로 기법와/);
      }
    }
  });
});

describe("card export", () => {
  it("keeps facts and interpretation apart in the Markdown copy", async () => {
    const { cardToMarkdown } = await import("@/lib/engine/cardText");
    const { sampleApi } = await import("./helpers");
    const { wander } = await import("@/lib/engine/wander");
    const { spark } = await import("@/lib/engine/spark");
    const api = sampleApi();
    const r = await wander(api, { seeds: ["concepts-learning"], wander: 0.5, limit: 2 });
    const card = await spark(api, { seedText: "공부 앱", path: r.discoveries[0].path, treeDistance: r.discoveries[0].treeDistance });
    expect(card.observed.week).toBeTruthy();
    expect(card.observed.panel.length).toBeGreaterThan(0);
    const md = cardToMarkdown(card);
    expect(md.indexOf("## 관측된 사실")).toBeLessThan(md.indexOf("## 창의적 해석"));
    expect(md).toContain("검증된 사실 아님");
    expect(md).toContain("출처: GenRank.com");
  });
});
