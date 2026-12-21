import { josa } from "@/lib/engine/josa";
import type { IdeaCard } from "@/lib/engine/spark";
import { LogoMark } from "./Logo";
import { SampleBadge } from "./SourceLine";

export function PathStrip({ path }: { path: Array<{ label: string; kind: string }> }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2" aria-label="발견 경로">
      {path.map((p, i) => (
        <li key={i} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden="true" className="h-px w-5 bg-amber/70" />}
          <span
            className={`rounded-full px-2.5 py-0.5 text-sm ${
              p.kind === "category" ? "border border-blue/50 text-ink" : "bg-violet/15 text-violet"
            }`}
          >
            {p.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function IdeaCardView({ card, id }: { card: IdeaCard; id?: string }) {
  const i = card.interpretation;
  return (
    <article id={id} className="rounded-2xl border border-line bg-surface p-6 sm:p-8 text-ink">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-amber">발견한 연결</p>
          <h2 tabIndex={-1} className="serif mt-1 text-2xl leading-snug outline-none sm:text-3xl">{card.title}</h2>
        </div>
        <LogoMark size={36} />
      </header>
      <div className="mt-5">
        <PathStrip path={card.observed.path} />
      </div>

      <section className="mt-7" aria-labelledby="observed">
        <h3 id="observed" className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-base font-semibold">
          관측된 사실 <span className="text-xs font-normal text-ink-3">GenRank.com 데이터에서 다시 확인한 관계</span>
        </h3>
        <ul className="mt-2 space-y-1.5 text-[15px] text-ink-2">
          {card.observed.evidence.map((e) => (
            <li key={e} className="border-l-2 border-blue/60 pl-3">{e}</li>
          ))}
        </ul>
        {card.observed.linkDetails?.length > 0 && (
          <div className="mt-4">
            <p className="text-xs text-ink-3">두 대상이 모두 답에 오르는 측정 질문</p>
            <ul className="mt-1 space-y-2 text-sm text-ink">
              {card.observed.linkDetails.map((d) => (
                <li key={d.question}>
                  “{d.question}”
                  <span className="mt-0.5 block text-xs text-ink-2">
                    {d.models.length > 0
                      ? `${d.models.join(", ")}: 이 질문에서 ${josa(d.a, "과/와")} ${josa(d.b, "을/를")} 모두 언급 (최근 4주)`
                      : `${josa(d.a, "과/와")} ${josa(d.b, "을/를")} 모두 언급한 AI 서비스는 아직 없음`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(card.observed.questionsFrom.length > 0 || card.observed.questionsTo.length > 0) && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {[
              { t: `‘${card.fields[0]}’에서 AI에게 묻는 질문`, q: card.observed.questionsFrom },
              { t: `‘${card.fields[card.fields.length - 1]}’에서 AI에게 묻는 질문`, q: card.observed.questionsTo },
            ].map((b) => (
              <div key={b.t}>
                <p className="text-xs text-ink-3">{b.t}</p>
                <ul className="mt-1 space-y-1 text-sm text-ink-2">
                  {b.q.slice(0, 2).map((q) => (
                    <li key={q}>“{q}”</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-7" aria-labelledby="interp">
        <h3 id="interp" className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-base font-semibold">
          창의적 해석 <span className="text-xs font-normal text-ink-3">경로를 바탕으로 Serendipity가 쓴 제안이며 검증된 사실이 아닙니다</span>
        </h3>
        <p className="serif mt-3 text-lg leading-relaxed">{i.idea}</p>
        <dl className="mt-4 grid gap-4 text-[15px] sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-3">해결하려는 문제</dt>
            <dd className="mt-1 text-ink-2">{i.problem}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">예상 사용자</dt>
            <dd className="mt-1 text-ink-2">{i.users}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">활용 사례</dt>
            <dd className="mt-1 text-ink-2">
              <ul className="list-disc space-y-1 pl-5">
                {i.useCases.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">이 연결이 흥미로운 이유</dt>
            <dd className="mt-1 text-ink-2">{i.whyInteresting}</dd>
          </div>
        </dl>
        <div className="mt-5">
          <p className="text-xs text-ink-3">더 물어볼 질문</p>
          <ul className="mt-1 space-y-1 text-[15px]">
            {i.nextQuestions.map((q) => (
              <li key={q} className="text-amber/90">{q}</li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-ink-3">
        <span>
          출처: GenRank.com
          {card.observed.week ? ` · ${card.observed.week} 주 측정` : ""}
          {card.observed.panel?.length ? ` · AI 서비스 ${card.observed.panel.length}곳 (${card.observed.panel.join(", ")})` : ""}
        </span>
        <span className="flex items-center gap-2">
          {card.sample && <SampleBadge />}
          <span>Serendipity로 발견</span>
        </span>
      </footer>
    </article>
  );
}
