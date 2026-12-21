import Link from "next/link";
import { HeroAtlas } from "@/components/HeroAtlas";
import { Logo } from "@/components/Logo";
import { SeedForm } from "@/components/SeedForm";
import { SourceLine } from "@/components/SourceLine";
import { getApi } from "@/lib/genrank";
import { topFields } from "@/lib/engine/annotate";
import { getTaxonomy } from "@/lib/engine/seed";

export const revalidate = 21600;

async function loadFacts() {
  try {
    const api = getApi();
    const [tax, models, runs] = await Promise.all([getTaxonomy(api), api.models().catch(() => null), api.runs().catch(() => null)]);
    return {
      tops: topFields(tax),
      categories: tax.size,
      models: models?.models.map((m) => m.name) ?? [],
      week: runs?.runs.find((r) => r.status === "completed")?.week_start ?? null,
      sample: api.mode() === "sample",
    };
  } catch {
    return { tops: [], categories: 0, models: [], week: null, sample: false };
  }
}

export default async function Home() {
  const f = await loadFacts();
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute top-[48vh] right-[-40vw] h-[100vmin] w-[100vmin] -translate-y-1/2 opacity-60 sm:right-[-22vw] lg:right-[-6vw] lg:opacity-80">
        <HeroAtlas tops={f.tops} />
      </div>

      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-10">
        <Logo />
        <nav className="flex gap-5 text-sm text-ink-2">
          <Link href="/notes" className="hover:text-ink">
            별자리 노트
          </Link>
          <Link href="/about" className="hover:text-ink">
            작동 방식
          </Link>
        </nav>
      </header>

      <main className="relative z-10 px-5 sm:px-10">
        <section className="max-w-2xl pt-[8vh] pb-20 lg:pt-[14vh]">
          <h1 className="serif text-[2.4rem] leading-[1.15] sm:text-6xl">What if your next idea was one connection away?</h1>
          <p className="serif mt-5 text-xl text-ink-2 sm:text-2xl">당신의 다음 아이디어는 하나의 연결 너머에 있을지도 모릅니다.</p>
          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink-2">
            AI 서비스 {f.models.length || 6}곳이 매주 같은 질문에 답할 때 어떤 대상을 함께 꺼내는지, GenRank.com이 관측한 관계망을 따라 걷습니다. 익숙한 분야에서 출발해, 생각지 못한 분야에 닿는 경로와 그 근거를 보여 드립니다.
          </p>
          <div className="mt-8">
            <SeedForm />
          </div>
          <div className="mt-8">
            <SourceLine sample={f.sample} week={f.week} />
          </div>
        </section>

        <section className="max-w-5xl border-t border-line py-14" aria-labelledby="how">
          <h2 id="how" className="serif text-2xl">
            세 걸음으로 걷습니다
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {[
              { t: "씨앗", d: "적은 문장을 GenRank.com의 분야와 실제로 측정된 질문에 이어 붙입니다. 왜 그 분야를 골랐는지도 보여 줍니다." },
              { t: "걷기", d: "같은 AI 답변에 함께 등장한 대상을 따라 다른 분야로 건너갑니다. 탐색 성향을 바꾸면 경로를 고르는 가중치가 실제로 바뀝니다." },
              { t: "불꽃", d: "발견한 경로를 아이디어 카드로 만듭니다. 관측된 사실과 Serendipity의 해석을 나눠 적고, 저장하거나 공유할 수 있습니다." },
            ].map((s, i) => (
              <li key={s.t}>
                <p className="text-sm text-amber">{i + 1}</p>
                <h3 className="serif mt-1 text-xl">{s.t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="max-w-5xl border-t border-line py-14" aria-labelledby="who">
          <h2 id="who" className="serif text-2xl">
            이럴 때 꺼내 쓰세요
          </h2>
          <ul className="mt-8 grid gap-8 sm:grid-cols-3">
            {[
              {
                who: "창업 아이디어를 찾는 사람",
                d: "떠오르는 아이디어가 모두 이미 있는 서비스와 닮아 있을 때. 다른 분야에서 이미 통한 방식을 근거와 함께 빌려 옵니다.",
                q: "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어",
              },
              {
                who: "탐구 주제를 고르는 학생",
                d: "좋아하는 과목 하나로는 주제가 뻔할 때. 두 분야를 이어 보고, 그 연결이 왜 생겼는지를 탐구 질문으로 가져갑니다.",
                q: "생물의 진화와 소프트웨어를 연결하고 싶어",
              },
              {
                who: "기획자와 창작자",
                d: "다음 콘텐츠나 공간, 행사의 각도를 찾을 때. 사람들이 AI에게 실제로 묻는 질문에서 출발합니다.",
                q: "도서관에서 새로운 경험을 만들고 싶어",
              },
            ].map((c) => (
              <li key={c.who}>
                <h3 className="serif text-xl">{c.who}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{c.d}</p>
                <Link href={`/explore?q=${encodeURIComponent(c.q)}`} className="mt-3 inline-block text-sm text-amber underline-offset-4 hover:underline">
                  “{c.q}”로 시작하기
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="max-w-3xl border-t border-line py-14" aria-labelledby="honest">
          <h2 id="honest" className="serif text-2xl">
            지도에 있는 선은 모두 관측된 관계입니다
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
            검색 엔진은 이미 아는 질문에 답하고, 챗봇은 그럴듯한 아이디어를 대신 써 줍니다. Serendipity는 AI 답변에서 실제로 함께 언급된 관계만 따라가기 때문에, 모든 연결에 몇 건의 답변에서 몇 곳의 AI 서비스가 그렇게 말했는지가 붙어 있습니다. 함께 언급되었다는 것은 비슷하다거나 원인이라는 뜻이 아니라, 왜 이어졌는지 궁금해할 만한 출발점이라는 뜻입니다.
          </p>
          <p className="mt-4 text-sm text-ink-3">
            {f.categories > 0 && `현재 지도에는 분야 ${f.categories.toLocaleString("ko-KR")}개가 있습니다. `}
            {f.models.length > 0 && `측정된 AI 서비스: ${f.models.join(", ")}.`}
          </p>
        </section>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-6 text-xs text-ink-3 sm:px-10">
        <SourceLine sample={f.sample} week={f.week} />
        <span>
          <a href="https://github.com/onyouu/SERENDIPITY" className="hover:text-ink" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </span>
      </footer>
    </div>
  );
}
