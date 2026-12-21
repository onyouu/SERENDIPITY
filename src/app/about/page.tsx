import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SourceLine } from "@/components/SourceLine";
import { getApi } from "@/lib/genrank";

export const metadata: Metadata = { title: "작동 방식" };

const ROUTES = [
  ["GET /categories", "분야 분류 체계(parent_key)와 분야 이름 검색, 측정 질문 문장 검색 → 씨앗 매칭, 새로움 계산"],
  ["GET /categories/{key}/graph", "한 분야에서 함께 언급된 대상들과 관계 강도(답변 수, AI 서비스 수) → 출발점의 관계망"],
  ["GET /entities/{id}/overview", "한 대상이 순위에 오른 모든 분야와 함께 언급된 대상 → 다른 분야로 건너가는 다리"],
  ["GET /entities/search", "‘노션’, ‘다윈’처럼 이름으로 시작할 때 그 대상이 속한 분야 찾기"],
  ["GET /categories/{key}/questions", "아이디어 카드에 실제로 측정된 질문 문장을 붙이기"],
  ["GET /models, GET /runs", "측정된 AI 서비스 이름과 최신 측정 주차 표시"],
];

export default function About() {
  const sample = getApi().mode() === "sample";
  return (
    <div className="min-h-dvh px-5 py-6 sm:px-10">
      <header className="mx-auto flex max-w-3xl items-center justify-between">
        <Logo />
        <Link href="/" className="text-sm text-ink-2 hover:text-ink">
          탐색하기
        </Link>
      </header>
      <main className="mx-auto mt-10 max-w-3xl space-y-12 pb-16 text-[15px] leading-relaxed text-ink-2">
        <section>
          <h1 className="serif text-4xl text-ink">Serendipity는 이렇게 걷습니다</h1>
          <p className="mt-4">
            GenRank.com은 AI 서비스 여러 곳에 매주 같은 질문을 던지고, 답변에 등장한 대상을 셉니다. 같은 답변에 함께 등장한 대상, 한 대상이 순위에 오른 여러 분야를 이으면 AI 답변의 관계망이 됩니다. Serendipity는 이 관계망 위를 걸으며, 시작 분야와 분류 체계에서 먼 분야에 닿는 근거 있는 경로를 찾습니다. GenRank.com 데이터가 없으면 지도에 그릴 선도, 걸을 길도 없습니다.
          </p>
        </section>

        <section>
          <h2 className="serif text-2xl text-ink">사용하는 GenRank.com API</h2>
          <dl className="mt-4 space-y-3">
            {ROUTES.map(([r, d]) => (
              <div key={r}>
                <dt className="text-ink">{r}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4">
            모든 호출은 서버에서만 하며 API 키는 브라우저로 내려가지 않습니다. 응답은 서버에 6시간 캐시하고, 같은 요청은 한 번만 보내며, 동시에 3개까지만 보냅니다. 429와 503에는 Retry-After만큼 기다렸다가 지수 백오프로 다시 시도하고, 하루 한도를 넘으면 다시 시도하지 않고 알려 드립니다. 원자료 전체를 내려받아 다시 배포하지 않고, 탐색에 필요한 부분만 그때그때 읽습니다.
          </p>
        </section>

        <section>
          <h2 className="serif text-2xl text-ink">탐색 알고리즘</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5">
            <li>
              <b className="text-ink">씨앗 매칭.</b> 문장을 낱말로 나누고 조사를 떼어, 분야 이름과의 글자쌍 유사도, GenRank.com의 분야 검색(측정 질문 문장 포함), 대상 이름 검색을 합쳐 시작 분야 후보를 고릅니다. 고른 이유를 화면에 보여 줍니다.
            </li>
            <li>
              <b className="text-ink">걸을 대상 고르기.</b> 시작 분야 관계망에서 열어 볼 대상을 고릅니다. ‘익숙한 연결’은 많이 언급된 대상을, ‘예상 밖의 연결’은 근거는 있지만 모든 것과 함께 언급되는 허브가 아닌 대상을 고릅니다. 두 번째 걸음에서는 시작 분야 밖에서 함께 언급된 대상을 엽니다.
            </li>
            <li>
              <b className="text-ink">개인화 PageRank.</b> 시작 분야로 되돌아가는 무작위 걷기로 각 분야에 머무는 확률을 계산합니다. 관측된 관계(순위 등장, 동시 언급)만 따라 걷고, 분류 체계나 인용 출처는 걷는 길로 쓰지 않습니다. 예상 밖으로 갈수록 연결 수의 제곱근으로 나눠 허브 쏠림을 줄입니다.
            </li>
            <li>
              <b className="text-ink">Serendipity 점수.</b> S = R<sup>1−0.6w</sup> × (0.05+N)<sup>2w</sup> × B<sup>w</sup> × E × H<sup>0.8w</sup>. R은 관련성(PageRank), N은 분류 체계 거리, B는 경로가 큰 분야의 경계를 넘는 정도, E는 경로 관계 강도의 기하평균, H는 허브 보정, w는 탐색 성향(0, 0.5, 1)입니다. w가 0이면 관련성과 근거만 남습니다. 점수는 한 출발점 안에서 순서를 정할 뿐, 아이디어의 우수성을 뜻하지 않습니다.
            </li>
            <li>
              <b className="text-ink">경로 다양화.</b> 같은 다리 대상이나 같은 큰 분야가 반복되면 점수를 깎아, 한 허브가 결과를 독차지하지 않게 합니다.
            </li>
            <li>
              <b className="text-ink">두 분야 잇기.</b> 양쪽 관계망을 동시에 읽고 대표 대상을 연 뒤, 아직 이어지지 않으면 바깥에서 함께 언급된 대상을 더 엽니다. 관계 강도의 음의 로그를 거리로 한 최단 경로를 최대 5걸음까지 찾고, 첫 다리를 바꿔 가며 서로 다른 경로를 3개까지 보여 줍니다.
            </li>
            <li>
              <b className="text-ink">아이디어 카드.</b> 카드를 만들기 직전에 경로의 모든 관계를 API에서 다시 확인합니다. 관측된 사실(관계, 언급 수, 실제 측정 질문)과 Serendipity가 템플릿으로 쓴 해석을 나눠 적습니다. 외부 LLM은 쓰지 않습니다.
            </li>
          </ol>
        </section>

        <section>
          <h2 className="serif text-2xl text-ink">한계</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li>함께 언급되었다는 것은 기능이 비슷하거나 인과관계가 있다는 뜻이 아닙니다. AI가 어떤 대상을 함께 꺼내는 경향을 보여 줄 뿐입니다.</li>
            <li>관계망은 GenRank.com이 측정한 질문과 최근 4주 답변에 한정됩니다. 측정되지 않은 분야나 대상은 지도에 나타나지 않습니다.</li>
            <li>분류 체계 거리는 분야가 얼마나 다른지에 대한 근사치입니다.</li>
            <li>아이디어 카드의 해석은 검증된 사실이 아니라 탐구를 시작하기 위한 제안입니다.</li>
            <li>한국어 인덱스(language=ko)만 사용합니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="serif text-2xl text-ink">개인정보</h2>
          <p className="mt-4">적은 문장은 분야를 찾고 카드 문구를 만드는 데만 쓰고 서버에 저장하거나 기록하지 않습니다. 저장한 노트는 이 브라우저(localStorage)에만 남습니다. 공유 링크에 내 문장을 넣을지는 직접 고릅니다.</p>
        </section>

        <section>
          <h2 className="serif text-2xl text-ink">만든 도구와 출처</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li>데이터: GenRank.com API v2 (출처: GenRank.com)</li>
            <li>프레임워크와 라이브러리: Next.js, React, Tailwind CSS, Zod, html-to-image, Vitest, Playwright (각 MIT 또는 Apache-2.0)</li>
            <li>글꼴: Gowun Batang, IBM Plex Sans KR (SIL Open Font License, Google Fonts)</li>
            <li>이미지와 로고: 직접 만든 SVG. 외부 이미지와 음악은 쓰지 않았습니다.</li>
            <li>AI 도구: 기획, 코드 작성, 테스트, 문서 작성에 Anthropic의 Claude(Claude Code)를 사용했습니다. 서비스 안에서는 AI 모델을 호출하지 않습니다.</li>
          </ul>
        </section>
        <SourceLine sample={sample} />
      </main>
    </div>
  );
}
