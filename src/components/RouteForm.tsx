/** Plain GET form: works before any script has loaded, and every search has an address of its own. */
export function RouteForm({ from = "", to = "", changes = 3 }: { from?: string; to?: string; changes?: number }) {
  const input = "w-full min-w-0 bg-transparent py-3 text-lg placeholder:text-ink-3 focus:outline-none";
  const row = "flex items-center gap-3 px-4 focus-within:shadow-[inset_0_0_0_3px_var(--color-mark)]";
  return (
    <form action="/route" className="border-2 border-ink bg-sign">
      <div className={`${row} border-b border-line`}>
        <label htmlFor="from" className="w-10 shrink-0 font-bold">
          출발
        </label>
        <input id="from" name="from" defaultValue={from} required minLength={1} maxLength={100} autoComplete="off" placeholder="좋아하는 것 (예: 등산, 아이유, 다이소)" className={input} />
      </div>
      <div className={`${row} border-b border-line`}>
        <label htmlFor="to" className="w-10 shrink-0 font-bold">
          도착
        </label>
        <input id="to" name="to" defaultValue={to} maxLength={100} autoComplete="off" placeholder="비워 두면 낯선 곳으로" className={input} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 pl-4">
        <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <legend className="sr-only">환승 횟수</legend>
          {[
            [1, "환승 1번, 가까이"],
            [2, "2번까지"],
            [3, "3번까지, 멀리"],
          ].map(([v, l]) => (
            <label key={v} className="flex items-center gap-1.5 py-1 text-[15px]">
              <input type="radio" name="n" value={v} defaultChecked={changes === v} className="h-4 w-4 accent-ink" />
              {l}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="w-full bg-ink px-6 py-3 text-base font-bold text-white hover:bg-ink-2 sm:w-auto">
          노선 찾기
        </button>
      </div>
    </form>
  );
}
