import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { GNode, Step, Tryout } from "@/lib/engine/types";
import { RankTrend } from "./RankTrend";

export function LineBadge({ line, prefix }: { line: GNode; prefix?: string }) {
  return (
    <Link href={line.href} className="inline-block px-2.5 py-0.5 text-[15px] font-bold text-white hover:underline" style={{ background: line.color }}>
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

/** The answer: things to try in the field that was found. */
export function Picks({ tryouts }: { tryouts: Tryout[] }) {
  return (
    <ul className="divide-y divide-line border-2 border-ink bg-sign">
      {tryouts.map((t) => (
        <li key={t.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <span className="min-w-0">
            <b className="text-xl">{t.name}</b>
            <External href={t.url} className="ml-3 text-sm text-ink-2">
              GenRank
            </External>
          </span>
          <a href={t.action.href} target="_blank" rel="noopener noreferrer" className="border-2 border-ink px-3 py-1.5 font-bold hover:bg-ink hover:text-white">
            {t.action.label}
            <span className="sr-only"> (새 창)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * Why this came up: from the liked field to the found one, through things that are ranked in two
 * fields at once. Each field has a colour; the bar changes colour where the two rankings meet.
 */
export function Why({ steps, week, trend = false }: { steps: Step[]; week: string; trend?: boolean }) {
  const last = steps[steps.length - 1].to;
  return (
    <ol className="route-in" aria-label="이어진 순서">
      <li className="track track-first pb-6" style={track(steps[0].from.color, 0)}>
        <span className="stop top-1.5" aria-hidden="true" />
        <p className="text-sm text-ink-2">좋아하는 분야</p>
        <LineBadge line={steps[0].from} />
      </li>
      {steps.map((s, i) => (
        <li key={s.via.id} className="track pb-6" style={track(s.to.color, i + 1)}>
          <span className="stop top-1" aria-hidden="true" />
          <p>
            <Link href={s.via.href} className="text-xl font-bold hover:underline">
              {s.via.label}
            </Link>
          </p>
          <ul className="mt-1 text-[15px] text-ink-2">
            {[
              { f: s.from, rank: s.fromRank, answers: s.fromAnswers },
              { f: s.to, rank: s.toRank, answers: s.toAnswers },
            ].map((x, k) => (
              <li key={x.f.id}>
                <External href={x.f.url}>{x.f.label}</External> <b className="text-ink">{x.rank}위</b>
                {k === 1 && "에도 있어요"}, AI 답변 {x.answers}건
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-3">
            {week} 주 · <External href={s.via.url}>GenRank에서 보기</External>
          </p>
          {trend && <RankTrend thing={s.via.key} fields={[s.from, s.to].map((f) => ({ key: f.key, label: f.label }))} />}
          {i < steps.length - 1 && (
            <p className="mt-3">
              <LineBadge line={s.to} />
            </p>
          )}
        </li>
      ))}
      <li className="track track-last" style={track(last.color, steps.length + 1)}>
        <span className="stop top-1" aria-hidden="true" />
        <p className="text-sm text-ink-2">찾은 분야</p>
        <LineBadge line={last} />
      </li>
    </ol>
  );
}

/** One line of text for a route: used in lists. */
export function RouteStrip({ steps }: { steps: Step[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[15px]">
      <span className="px-2 font-bold text-white" style={{ background: steps[0].from.color }}>
        {steps[0].from.label}
      </span>
      {steps.map((s) => (
        <span key={s.via.id} className="contents">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border-[3px] border-ink bg-sign" />
            {s.via.label}
          </span>
          <span className="px-2 font-bold text-white" style={{ background: s.to.color }}>
            {s.to.label}
          </span>
        </span>
      ))}
    </span>
  );
}

export const tripHref = (path: string[]) => `/trip?p=${path.join("~")}`;
