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
        if (r.status === 503) return setState({ s: "off" });
        if (!r.ok) return setState({ s: "busy" });
        setState({ s: "ready", lines: (await r.json()).lines });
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
    <ul className="text-sm text-ink-2">
      {shown.map((f) => (
        <li key={f.key}>
          {f.label} 순위 흐름: {f.points.map((p) => `${Number(p.week.slice(5, 7))}/${Number(p.week.slice(8))} ${p.rank}위`).join(" → ")}
        </li>
      ))}
    </ul>
  );
}
