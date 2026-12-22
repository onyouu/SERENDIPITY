/** Plain GET form: works before any script has loaded, and every search has an address of its own. */
export function RouteForm({ from = "", to = "", changes = 3, compact = false }: { from?: string; to?: string; changes?: number; compact?: boolean }) {
  const input = "w-full min-w-0 bg-transparent px-4 py-3 text-lg placeholder:text-ink-3 focus:outline-none focus-visible:shadow-[inset_0_0_0_3px_var(--color-mark)]";
  const distance = (
    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <legend className="float-left mr-4 py-1 text-[15px] font-bold">얼마나 낯선 걸로?</legend>
      {[
        [1, "조금"],
        [2, "꽤"],
        [3, "아주"],
      ].map(([v, l]) => (
        <label key={v} className="flex items-center gap-1.5 py-1 text-[15px]">
          <input type="radio" name="n" value={v} defaultChecked={changes === v} className="h-4 w-4 accent-ink" />
          {l}
        </label>
      ))}
    </fieldset>
  );
  return (
    <form action="/route">
      <label htmlFor="from" className={compact ? "sr-only" : "mb-2 block font-bold"}>
        좋아하는 것
      </label>
      <div className="flex border-2 border-ink bg-sign">
        <input id="from" name="from" defaultValue={from} required maxLength={100} autoComplete="off" placeholder="등산, 아이유, 다이소…" className={input} />
        <button type="submit" className="shrink-0 bg-ink px-5 font-bold text-white hover:bg-ink-2">
          찾기
        </button>
      </div>
      {!compact && <div className="mt-3">{distance}</div>}
      <details className="mt-2 text-[15px]" open={!!to}>
        <summary className="w-fit cursor-pointer py-1 text-ink-2 underline underline-offset-4">{compact ? "더 자세히 찾기" : "이어 보고 싶은 분야가 따로 있어요"}</summary>
        {compact && <div className="mt-2">{distance}</div>}
        <label htmlFor="to" className="mt-2 mb-1 block font-bold">
          이어 볼 분야
        </label>
        <input id="to" name="to" defaultValue={to} maxLength={100} autoComplete="off" placeholder="커피" className={`${input} border-2 border-line bg-sign`} />
      </details>
    </form>
  );
}
