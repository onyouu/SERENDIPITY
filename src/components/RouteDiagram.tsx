import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { GNode, Step, Tryout } from "@/lib/engine/types";
import { RankTrend } from "./RankTrend";

export function LineBadge({ line, prefix }: { line: GNode; prefix?: string }) {
  return (
    <Link href={line.href} className="inline-block px-2.5 py-0.5 text-[15px] font-semibold text-white hover:underline" style={{ background: line.color }}>
      {prefix}
      {line.label}
    </Link>
  );
}

export function External({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-2 hover:no-underline ${className}`}>
      {children}
      <span className="sr-only"> (새 창)</span>
    </a>
  );
}

const track = (color: string | undefined, i: number) => ({ "--track": color, "--i": i }) as CSSProperties;

/**
 * A walk drawn as metro directions: each field is a line, each thing ranked in two fields is the
 * transfer station between them, and its rank is its place on either line.
 */
export function RouteDiagram({ steps, tryouts, week, trend = false }: { steps: Step[]; tryouts: Tryout[]; week: string; trend?: boolean }) {
  const last = steps[steps.length - 1].to;
  return (
    <ol className="route-in" aria-label="경로">
      <li className="track track-first pb-6" style={track(steps[0].from.color, 0)}>
        <span className="stop top-1.5" aria-hidden="true" />
        <p className="text-sm text-ink-2">출발</p>
        <LineBadge line={steps[0].from} />
      </li>
      {steps.map((s, i) => (
        <li key={s.via.id} className="track pb-6" style={track(s.to.color, i + 1)}>
          <span className="stop top-1" aria-hidden="true" />
          <p>
            <Link href={s.via.href} className="text-xl font-bold hover:underline">
              {s.via.label}
            </Link>
            <span className="ml-2 text-sm text-ink-2">에서 환승</span>
          </p>
          <ul className="mt-1 text-[15px] text-ink-2">
            {[
              { f: s.from, rank: s.fromRank, answers: s.fromAnswers },
              { f: s.to, rank: s.toRank, answers: s.toAnswers },
            ].map((x) => (
              <li key={x.f.id}>
                <External href={x.f.url}>{x.f.label}</External> <b className="text-ink">{x.rank}위</b>, AI 답변 {x.answers}건
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-3">
            {week} 주 · <External href={s.via.url}>GenRank에서 보기</External>
          </p>
          {trend && <RankTrend thing={s.via.key} fields={[s.from, s.to].map((f) => ({ key: f.key, label: f.label }))} />}
          <p className="mt-3">
            <LineBadge line={s.to} />
          </p>
        </li>
      ))}
      <li className="track track-last" style={track(last.color, steps.length + 1)}>
        <span className="stop top-1" aria-hidden="true" />
        <p className="text-sm text-ink-2">도착. 여기서 하나만 골라 보세요</p>
        <ul className="mt-2 divide-y divide-line border-y border-line bg-sign">
          {tryouts.map((t) => (
            <li key={t.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5">
              <span>
                <b>{t.name}</b>
                <span className="block text-sm text-ink-2">{t.why}</span>
              </span>
              <span className="flex items-center gap-3 text-sm">
                <External href={t.url} className="text-ink-2">
                  GenRank
                </External>
                <a href={t.action.href} target="_blank" rel="noopener noreferrer" className="border-2 border-ink px-3 py-1.5 font-semibold hover:bg-ink hover:text-white">
                  {t.action.label}
                </a>
              </span>
            </li>
          ))}
        </ul>
      </li>
    </ol>
  );
}

/** One line of text for a route: used in lists. */
export function RouteStrip({ steps }: { steps: Step[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[15px]">
      <span className="px-2 font-semibold text-white" style={{ background: steps[0].from.color }}>
        {steps[0].from.label}
      </span>
      {steps.map((s) => (
        <span key={s.via.id} className="contents">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border-[3px] border-ink bg-sign" />
            {s.via.label}
          </span>
          <span className="px-2 font-semibold text-white" style={{ background: s.to.color }}>
            {s.to.label}
          </span>
        </span>
      ))}
    </span>
  );
}

export const tripHref = (path: string[]) => `/trip?p=${path.join("~")}`;
