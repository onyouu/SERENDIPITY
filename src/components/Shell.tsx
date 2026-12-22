import Link from "next/link";
import type { ReactNode } from "react";
import { getAtlas } from "@/lib/atlas";

/** Frame of the pages that are read, not explored. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <Link href="/" className="text-lg font-bold tracking-tight">
            Serendipity
          </Link>
          <Link href="/" className="py-2 text-sm text-ink-2 hover:underline">
            지도로 돌아가기
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-10 pb-16">{children}</main>
      <footer className="border-t border-line">
        <p className="mx-auto max-w-3xl px-5 py-5 text-sm text-ink-3">
          측정 출처:{" "}
          <a href="https://www.genrank.com/ko-kr" className="underline" target="_blank" rel="noopener noreferrer">
            GenRank.com
          </a>{" "}
          ({getAtlas().week} 주).{" "}
          <a href="https://github.com/onyouu/SERENDIPITY" className="underline" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
