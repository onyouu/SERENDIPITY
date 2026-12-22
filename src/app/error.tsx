"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-20">
      <h1 className="text-2xl font-bold">열차가 멈췄습니다</h1>
      <p className="mt-3 text-ink-2">화면을 그리다 문제가 생겼습니다. 다시 시도해도 같으면 처음 화면에서 출발해 주세요.</p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={reset} className="bg-ink px-5 py-2.5 font-bold text-white">
          다시 시도
        </button>
        {/* A full page load, because the client state is what failed. */}
        <a href="/" className="border-2 border-ink px-5 py-2 font-bold">
          처음 화면으로
        </a>
      </div>
    </main>
  );
}
