import type { Metadata } from "next";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";

export const metadata: Metadata = {
  title: "지도 읽는 법",
  description: "Serendipity 지도에서 노선, 역, 환승역이 뜻하는 것과 연결을 고르는 기준, 담은 범위와 한계를 설명합니다.",
  alternates: { canonical: "/about" },
};

export default function About() {
  const atlas = getAtlas();
  const { data } = atlas;
  const things = Object.values(data.things);
  const transfers = things.filter((t) => Object.keys(t.in).length > 1).length;
  const h2 = "text-xl font-bold text-ink";
  const term = "font-bold text-ink";
  return (
    <Shell>
      <h1 className="text-3xl font-bold sm:text-4xl">지도 읽는 법</h1>
      <div className="mt-8 space-y-10 text-[17px] text-ink-2">
        <dl className="space-y-4">
          <div>
            <dt className={term}>노선</dt>
            <dd>하나의 분야입니다. 들어갈수록 더 작은 분야의 노선으로 나뉩니다.</dd>
          </div>
          <div>
            <dt className={term}>역</dt>
            <dd>그 분야를 물었을 때 AI가 답변에서 꺼낸 이름입니다.</dd>
          </div>
          <div>
            <dt className={term}>환승역</dt>
            <dd>둘 이상의 분야에 모두 있는 이름입니다. 검은 테두리로 그립니다. 노선이 겹쳐도 함께 쓰는 이름이 없으면 역을 두지 않습니다.</dd>
          </div>
          <div>
            <dt className={term}>나란한 역</dt>
            <dd>같은 답변에 함께 나온 이름입니다. 여러 분야에 있는 것과는 다른 관계라서 환승역으로 그리지 않습니다.</dd>
          </div>
        </dl>
        <section>
          <h2 className={h2}>누가 언제 쓰나</h2>
          <p className="mt-2">늘 보던 분야의 소식과 추천만 맴도는 사람이, 자기 전이나 이동 중 몇 분 동안 모르는 세상을 구경하고 싶을 때 엽니다. 찾을 말을 정하지 않아도 오늘의 발견에서 시작해 옆 역으로 계속 갈 수 있습니다. 오늘의 발견은 날마다, 역은 매주 바뀝니다. 마음에 든 길은 공유하거나 그림으로 저장합니다.</p>
        </section>
        <section>
          <h2 className={h2}>어떤 연결을 보여 주나</h2>
          <p className="mt-2">두 분야에 함께 있는 이름은 많지만 모두 흥미롭지는 않습니다. 다섯 가지를 곱해 값이 큰 연결부터 그립니다.</p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>두 분야 모두에서 여러 답변에 나왔는가. 적은 쪽을 기준으로 봅니다.</li>
            <li>양쪽에서 다른 이름과 함께 나왔는가. 외따로 한 번 섞인 이름을 거릅니다.</li>
            <li>드문 이름인가. 넷플릭스처럼 어디에나 있는 이름은 아무것도 설명하지 못합니다.</li>
            <li>두 분야가 서로 먼가. 분류에서 떨어져 있고 함께 쓰는 이름이 적을수록 뜻밖입니다.</li>
            <li>당연하지 않은가. 과자 회사가 &lsquo;브랜드&rsquo;에도 있다는 것은 발견이 아닙니다.</li>
          </ul>
          <p className="mt-3">이 기준과 지도 배치는 Serendipity가 만든 것이며 GenRank.com의 평가가 아닙니다. 연결은 원인이나 닮음을 뜻하지 않습니다.</p>
        </section>
        <section>
          <h2 className={h2}>담은 것과 담지 않은 것</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>노선은 GenRank.com이 한국어로 묻는 카테고리 전체이고, 가장 작은 분야가 {atlas.lineKeys().length}개입니다. {atlas.fieldKeys().length < atlas.lineKeys().length ? `그중 ${atlas.fieldKeys().length}개는 미리 100위까지 읽어 환승역을 찾았습니다. 나머지는 노선을 열 때 GenRank.com에서 바로 불러옵니다.` : "매주 모두 100위까지 읽어 환승역을 찾습니다."}</li>
            <li>환승역 {transfers.toLocaleString("ko-KR")}개와 분야별로 잘 알려진 이름 열 개까지만 저장합니다. 지수 전체를 옮겨 담지 않기 위해서입니다.</li>
            <li>이름이 같은 서로 다른 대상이라고 GenRank.com이 표시한 것은 뺐습니다. 표시되지 않은 것은 섞여 있을 수 있어, 언급이 적은 연결에는 주의를 붙입니다.</li>
            <li>{data.week} 주에 측정한 지도입니다. 노선과 그 자리는 그대로 두고, 역과 환승역만 매주 새 측정으로 바꿉니다.</li>
            <li>측정된 AI 서비스: {data.models.join(", ")}.</li>
          </ul>
        </section>
        <section>
          <h2 className={h2}>개인정보</h2>
          <p className="mt-2">가 본 역은 이 브라우저에만 저장합니다. 지도에 없는 이름을 찾으면 그 낱말이 GenRank.com 검색으로 전달됩니다.</p>
        </section>
        <section>
          <h2 className={h2}>쓴 것</h2>
          <p className="mt-2">데이터 GenRank.com API v2. Next.js, React, Tailwind CSS, Zod, Vitest, Playwright(MIT 또는 Apache-2.0). 글꼴 IBM Plex Sans KR(SIL OFL). 기획, 코드, 문서 작성에 Claude Code를 썼습니다.</p>
        </section>
      </div>
    </Shell>
  );
}
