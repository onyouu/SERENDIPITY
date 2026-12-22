import Link from "next/link";
import type { ReactNode } from "react";
import { getAtlas } from "@/lib/atlas";

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const width = wide ? "max-w-5xl" : "max-w-3xl";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b-4 border-ink bg-sign">
        <div className={`mx-auto flex ${width} items-center justify-between gap-3 px-4 py-3 sm:px-6`}>
          <Link href="/" className="text-lg font-bold tracking-tight">
            Serendipity
          </Link>
          <nav aria-label="주요 메뉴" className="flex text-sm text-ink-2">
            {[
              ["/lines", "전체 노선"],
              ["/log", "탑승 기록"],
              ["/about", "만든 방법"],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="px-2 py-2 hover:text-ink hover:underline sm:px-3">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className={`mx-auto w-full ${width} flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-10`}>{children}</main>
      <footer className="border-t border-line bg-sign">
        <div className={`mx-auto flex ${width} flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-5 text-sm text-ink-2 sm:px-6`}>
          <Source />
          <a href="https://github.com/onyouu/SERENDIPITY" className="underline" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}

/** Attribution with the measured week, shown wherever figures are. */
export function Source() {
  const { data } = getAtlas();
  return (
    <p>
      출처:{" "}
      <a href="https://www.genrank.com/ko-kr" className="underline" target="_blank" rel="noopener noreferrer">
        GenRank.com
      </a>{" "}
      ({data.week} 주 측정). 경로는 Serendipity가 이었습니다.
    </p>
  );
}
