import type { Metadata } from "next";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";

export const metadata: Metadata = {
  title: "찾는 방법",
  description: "GenRank.com의 분야별 순위와 함께 언급된 관계로 다른 분야를 찾는 방법, 길을 고르는 식, 한계를 설명합니다.",
  alternates: { canonical: "/about" },
};

export default function About() {
  const { data } = getAtlas();
  const h2 = "text-xl font-bold text-ink";
  return (
    <Shell>
      <h1 className="text-3xl font-bold sm:text-4xl">찾는 방법</h1>
      <div className="mt-6 space-y-10 text-ink-2">
        <section>
          <h2 className={h2}>징검다리 이름</h2>
          <p className="mt-2">
            GenRank.com은 AI 서비스에 매주 같은 질문을 던져, 답변에 나온 이름으로 분야별 순위를 매깁니다. 어떤 이름은 두 분야의 순위에 모두 있습니다. 마인크래프트는 PC 게임 순위에도, 장난감 순위에도 있습니다. 그런 이름을 징검다리 삼아 게임에서 장난감으로, 다시 다음 분야로 건너갑니다. 도착한 분야에서 해 볼 만한 것 세 가지를 보여 드립니다.
          </p>
        </section>
        <section>
          <h2 className={h2}>읽는 데이터</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <code>/categories/&#123;key&#125;/graph</code>: 분야마다 순위 100위까지의 이름, 최근 4주 답변 수, 같은 답변에 함께 나온 이름. 답변 2건 이상에 나온 이름만 징검다리로 씁니다.
            </li>
            <li>
              <code>/categories</code>: 분야의 위아래 관계. 두 분야가 얼마나 먼지 잽니다.
            </li>
            <li>
              <code>/entities/&#123;id&#125;/overview</code>: 징검다리의 주별 순위 흐름. 이유와 이름 화면을 열 때 실시간으로 읽습니다. 측정 방법이 크게 바뀐 주는 서로 비교하지 않습니다.
            </li>
            <li>
              <code>/entities/search</code>: 저장해 둔 지도에 없는 이름이나 별명을 적었을 때 분야를 찾습니다.
            </li>
          </ul>
          <p className="mt-3">
            지금 지도는 {data.week} 주 것입니다. 한국어 순위는 일주일에 한 번 새로 나오므로, 새 순위가 나오면 다시 읽어 저장합니다. 분야마다 상위 10개와 징검다리만 저장하고 전체 순위는 GenRank.com으로 연결합니다. 측정된 AI 서비스: {data.models.join(", ")}.
          </p>
        </section>
        <section>
          <h2 className={h2}>길을 고르는 식</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>징검다리가 두 분야에서 순위가 높고 답변이 많을수록 튼튼한 길로 봅니다. 넷플릭스처럼 여러 분야에 두루 있는 이름은 뜻밖의 연결이 아니므로 값을 낮춥니다.</li>
            <li>건너는 횟수마다 가장 튼튼한 길을 찾습니다. 같은 분야나 같은 이름은 두 번 지나지 않습니다.</li>
            <li>
              찾은 분야의 점수 S = R<sup>1−0.6w</sup> × (0.05+N)<sup>2w</sup> × B<sup>w</sup> × E × H<sup>0.8w</sup>. R은 시작한 분야에서 걸어서 닿을 확률(개인화 PageRank), N은 두 분야의 거리, B는 큰 분야를 넘는 비율, E는 길의 튼튼함, H는 징검다리가 얼마나 흔하지 않은지입니다. w는 낯선 정도가 조금이면 0(한 번 건넘), 꽤면 0.5(두 번까지), 아주면 1(세 번까지)입니다.
            </li>
            <li>같은 이름이나 비슷한 분야가 이어지면 점수를 깎아 서로 다른 분야를 보여 줍니다.</li>
            <li>찾은 분야에서는 마지막 징검다리와 같은 답변에 함께 나온 이름을 먼저, 그다음 순위가 높은 이름을 권합니다.</li>
          </ol>
          <p className="mt-3">이 식과 경로는 Serendipity가 만든 것이며 GenRank.com의 평가가 아닙니다. 같은 주에 같은 곳에서 출발하면 언제나 같은 길이 나옵니다. 화면을 만드는 동안 생성형 AI를 부르지 않습니다.</p>
        </section>
        <section>
          <h2 className={h2}>알아 둘 점</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>두 순위에 함께 올랐다고 해서 두 분야가 비슷하거나 서로 영향을 준다는 뜻은 아닙니다.</li>
            <li>취미와 문화에 가까운 분야를 골라 읽었습니다. 병원, 법률, 업무용 서비스 같은 분야는 없습니다.</li>
            <li>징검다리가 없는 분야가 있습니다. 그럴 때는 길을 지어내지 않고 없다고 알려 드립니다.</li>
            <li>이름이 같은 다른 대상이 GenRank.com에서 하나로 묶여 있으면 엉뚱한 징검다리가 생길 수 있습니다.</li>
          </ul>
        </section>
        <section>
          <h2 className={h2}>개인정보</h2>
          <p className="mt-2">내 기록은 이 브라우저에만 저장합니다. 지도에 없는 이름을 적으면 그 낱말이 GenRank.com 검색으로 전달되고, 요청 기록이 그곳에 남습니다.</p>
        </section>
        <section>
          <h2 className={h2}>쓴 것</h2>
          <p className="mt-2">
            데이터 GenRank.com API v2. Next.js, React, Tailwind CSS, Zod, Vitest, Playwright(MIT 또는 Apache-2.0). 글꼴 IBM Plex Sans KR(SIL OFL). 기획, 코드, 문서 작성에 Claude Code를 썼습니다.
          </p>
        </section>
      </div>
    </Shell>
  );
}
