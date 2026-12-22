"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Found } from "@/lib/map/find";
import type { Go } from "./Explorer";

/** An aid for people who arrive with a name in mind. The map works without it. */
export function SearchBox({ go, stationsOnly = false, autoFocus = false, label = "이름이나 분야 찾기" }: { go: Go; stationsOnly?: boolean; autoFocus?: boolean; label?: string }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const typing = useRef<AbortController | null>(null);

  const ask = async (text: string, finished: boolean) => {
    typing.current?.abort();
    const stop = (typing.current = new AbortController());
    try {
      const r = await fetch(`/api/find?q=${encodeURIComponent(text)}${finished ? "&ask=1" : ""}`, { signal: stop.signal });
      const f = (await r.json()) as Found;
      setFound(f);
      setActive(-1);
      return f;
    } catch {
      return null;
    }
  };
  useEffect(() => {
    if (!q.trim()) return setFound(null);
    const t = setTimeout(() => ask(q, false), 140);
    return () => clearTimeout(t);
  }, [q]);

  const rows = [...(found?.stations ?? []).map((s) => ({ at: s.at, name: s.name, fields: s.fields, line: false })), ...(stationsOnly ? [] : (found?.lines ?? [])).map((l) => ({ at: l.at!, name: l.name, fields: [l], line: true }))];
  const choose = (at: string) => {
    setOpen(false);
    setQ("");
    go(at);
  };

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 lg:max-w-md"
      onSubmit={async (e) => {
        e.preventDefault();
        if (active >= 0 && rows[active]) return choose(rows[active].at);
        const f = await ask(q, true);
        setOpen(true);
        const only = f && !f.near ? (f.stations[0]?.at ?? (stationsOnly ? undefined : f.lines[0]?.at)) : undefined;
        if (only) choose(only);
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <input
        type="search"
        value={q}
        maxLength={60}
        autoFocus={autoFocus}
        autoComplete="off"
        role="combobox"
        aria-label={label}
        aria-expanded={open && rows.length > 0}
        aria-controls={id}
        aria-activedescendant={active >= 0 ? `${id}${active}` : undefined}
        placeholder={label}
        className="w-full rounded-full border border-ink-3 bg-paper px-4 py-2 text-base placeholder:text-ink-3"
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          setActive((a) => (rows.length ? (a + (e.key === "ArrowDown" ? 1 : rows.length) + (a < 0 && e.key === "ArrowUp" ? 1 : 0)) % rows.length : -1));
        }}
      />
      {open && q.trim() && found && (
        <div className="absolute top-full right-0 left-0 z-30 mt-1 max-h-[60dvh] overflow-auto rounded-xl border border-line bg-paper py-2 shadow-lg">
          {(found.near || !rows.length) && (
            <p className="px-4 py-1.5 text-sm text-ink-2" role="status">
              {rows.length ? "이번 주 지도에 그 이름은 없습니다. 비슷한 곳입니다." : "이번 주 지도에 없는 이름입니다. 더 넓은 말로 찾거나 지도에서 가까운 분야를 눌러 보세요."}
            </p>
          )}
          <ul id={id} role="listbox" aria-label="찾은 곳">
            {rows.map((r, i) => (
              <li key={r.at} id={`${id}${i}`} role="option" aria-selected={i === active} onPointerDown={(e) => e.preventDefault()} onClick={() => choose(r.at)} className={`flex cursor-pointer flex-wrap items-center gap-x-2 px-4 py-2 hover:bg-ground ${i === active ? "bg-ground" : ""}`}>
                {r.line ? (
                  <span className="plate" style={{ background: r.fields[0].color }}>{r.name}</span>
                ) : (
                  <>
                    <b>{r.name}</b>
                    <span className="text-sm text-ink-3">{r.fields.map((f) => f.name).join(", ")}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
