"use client";

import { useEffect, useState } from "react";
import type { RankLine } from "@/lib/engine/history";

type State = { s: "loading" } | { s: "ready"; lines: RankLine[] } | { s: "off" } | { s: "busy" };

/** Weekly ranks read live from GenRank.com. The route itself never waits for this. */
export function RankTrend({ thing, fields }: { thing: string; fields: Array<{ key: string; label: string }> }) {
  const [state, setState] = useState<State>({ s: "loading" });
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/history?thing=${encodeURIComponent(thing)}`, { signal: stop.signal })
      .then(async (r) => {
        // Read the answer even when it is an error; an unread one keeps the connection open.
        const body = await r.json();
        setState(r.ok ? { s: "ready", lines: body.lines } : { s: r.status === 503 ? "off" : "busy" });
      })
      .catch(() => !stop.signal.aborted && setState({ s: "busy" }));
    return () => stop.abort();
  }, [thing]);

  if (state.s === "off") return null;
  if (state.s === "loading") return <p className="text-sm text-ink-3">지난 순위를 읽는 중</p>;
  if (state.s === "busy") return <p className="text-sm text-ink-3">지난 순위는 지금 읽지 못했습니다. GenRank에서 볼 수 있습니다.</p>;
  const shown = fields.flatMap((f) => {
    const points = state.lines.find((l) => l.field === f.key)?.points ?? [];
    return points.length > 1 ? [{ ...f, points }] : [];
  });
  if (!shown.length) return null;
  return (
    <ul className="mt-1 text-sm text-ink-2">
      {shown.map((f) => (
        <li key={f.key} className="flex flex-wrap items-center gap-x-2">
          <Spark ranks={f.points.map((p) => p.rank)} />
          <span>
            {f.label} {f.points.map((p) => p.rank).join(", ")}위 <span className="text-ink-3">({day(f.points[0].week)}부터 매주)</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const day = (week: string) => `${Number(week.slice(5, 7))}/${Number(week.slice(8))}`;

/** Up is a better rank. The numbers beside it say the same thing, so it is hidden from screen readers. */
function Spark({ ranks }: { ranks: number[] }) {
  const [min, max] = [Math.min(...ranks), Math.max(...ranks)];
  const at = ranks.map((r, i) => [4 + (i * 40) / (ranks.length - 1), max === min ? 9 : 4 + ((r - min) * 10) / (max - min)]);
  const [x, y] = at[at.length - 1];
  return (
    <svg width="48" height="18" viewBox="0 0 48 18" aria-hidden="true" className="shrink-0">
      <polyline points={at.map((p) => p.join()).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx={x} cy={y} r="3" fill="currentColor" />
    </svg>
  );
}
