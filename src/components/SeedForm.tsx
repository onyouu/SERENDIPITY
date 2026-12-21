"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = [
  "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어",
  "음악과 인공지능을 결합하고 싶어",
  "도서관에서 새로운 경험을 만들고 싶어",
  "생물의 진화와 소프트웨어를 연결하고 싶어",
  "새로운 형태의 여행 서비스를 만들고 싶어",
];

export function SeedForm() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hint, setHint] = useState("");
  const go = (text: string) => {
    const t = text.trim();
    if (t.length < 2) {
      setHint("두 글자 이상 적어 주세요. 아래 예시를 눌러 바로 시작할 수도 있어요.");
      return;
    }
    setHint("");
    router.push(`/explore?q=${encodeURIComponent(t)}`);
  };
  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(q);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="hero-seed" className="sr-only">
          관심사나 고민
        </label>
        <input
          id="hero-seed"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={200}
          aria-describedby="hero-seed-hint"
          placeholder="요즘 붙잡고 있는 관심사나 고민을 한 문장으로"
          className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3.5 text-base text-ink placeholder:text-ink-3 focus:border-amber"
          autoComplete="off"
        />
        <button type="submit" className="rounded-xl bg-amber px-5 py-3.5 text-base font-semibold text-space hover:brightness-105">
          탐색 시작
        </button>
      </form>
      <p id="hero-seed-hint" className="mt-2 min-h-5 text-sm text-amber" role="status">
        {hint}
      </p>
      <div className="mt-2">
        <p className="text-xs text-ink-3">이렇게 시작해 볼 수 있어요</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <li key={e}>
              <button type="button" onClick={() => go(e)} className="rounded-full border border-line px-3 py-1.5 text-left text-sm text-ink-2 hover:border-ink-3 hover:text-ink">
                {e}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
