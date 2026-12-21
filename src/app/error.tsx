"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="serif text-3xl">지도를 그리다 멈췄습니다</p>
        <p className="mt-3 text-ink-2">잠시 뒤 다시 시도해 주세요. 문제가 계속되면 GenRank.com API가 응답하지 않는 중일 수 있습니다.</p>
        <button type="button" onClick={reset} className="mt-6 rounded-lg bg-amber px-4 py-2 font-semibold text-space">
          다시 시도
        </button>
      </div>
    </main>
  );
}
