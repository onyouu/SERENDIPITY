export function SampleBadge() {
  return (
    <span
      className="rounded border border-amber/60 px-1.5 py-0.5 text-xs text-amber"
      title="GENRANK_API_KEY가 설정되지 않아 문서의 응답 형식을 흉내 낸 샘플 데이터로 동작 중입니다. 숫자는 GenRank.com의 측정값이 아닙니다."
    >
      샘플 데이터
    </span>
  );
}

export function SourceLine({ sample, week }: { sample?: boolean; week?: string | null }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
      <span>
        출처:{" "}
        <a href="https://www.genrank.com" target="_blank" rel="noopener noreferrer" className="text-ink-2 underline decoration-line underline-offset-2 hover:text-ink">
          GenRank.com
        </a>
      </span>
      {week && !sample && <span>{week} 주 측정</span>}
      {sample && <SampleBadge />}
    </p>
  );
}
