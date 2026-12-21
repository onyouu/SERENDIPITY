const PARTS = [
  { k: "relevance", l: "관련성", hint: "시작 분야에서 관측된 관계를 따라 걸을 때 이곳에 머무는 확률 (개인화 PageRank)" },
  { k: "novelty", l: "새로움", hint: "분류 체계에서 시작 분야와 떨어진 정도" },
  { k: "bridge", l: "다리", hint: "경로가 큰 분야의 경계를 넘는 정도" },
  { k: "evidence", l: "근거", hint: "경로의 관측 관계가 얼마나 많은 AI 답변에 기대는지" },
] as const;

export function ScoreBars({ score }: { score: { relevance: number; novelty: number; bridge: number; evidence: number } }) {
  return (
    <dl className="grid grid-cols-4 gap-2">
      {PARTS.map((p) => (
        <div key={p.k} title={p.hint}>
          <dt className="text-[11px] text-ink-3">{p.l}</dt>
          <dd className="mt-1 h-1 rounded bg-line-soft">
            <span className="sr-only">{Math.round(score[p.k] * 100)}점</span>
            <div aria-hidden="true" className="h-1 rounded bg-ink-2" style={{ width: `${Math.max(4, score[p.k] * 100)}%` }} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
