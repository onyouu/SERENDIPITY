"use client";

import { useState } from "react";
import type { Evidence, FieldTag, MapView, Tag } from "@/lib/map/types";
import { plain, type Go } from "./Explorer";
import { RankTrend } from "./RankTrend";
import { SearchBox } from "./SearchBox";

/** What the map cannot say by itself. Ranks and counts wait behind one fold. */
export function MapPanel({ view, visited, go, week, titleRef, failed, waiting }: { view: MapView; visited: Tag[]; go: Go; week: string; titleRef: React.RefObject<HTMLHeadingElement | null>; failed: boolean; waiting: boolean }) {
  const p = view.panel;
  const To = ({ tag, className = "" }: { tag: Tag; className?: string }) =>
    tag.at ? (
      <a href={tag.at} onClick={(e) => plain(e) && (e.preventDefault(), go(tag.at!))} className={`underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink ${className}`}>
        {tag.name}
      </a>
    ) : (
      <span className={className}>{tag.name}</span>
    );
  const Field = ({ f }: { f: FieldTag }) => (
    <a href={f.at ?? "/"} onClick={(e) => plain(e) && (e.preventDefault(), go(f.at ?? "/"))} className="plate" style={{ background: f.color }}>
      {f.name}
    </a>
  );

  return (
    <aside className="map-panel" aria-label="이곳에 대하여">
      {failed && <p role="alert" className="mb-4 border-l-4 border-mark pl-3">지도를 불러오지 못했습니다. 다시 눌러 주세요.</p>}
      <p role="status" className={waiting ? "mb-4 border-l-4 border-ink pl-3" : "sr-only"}>{waiting ? "GenRank.com에서 역을 불러오고 있습니다." : ""}</p>
      <h1 ref={titleRef} tabIndex={-1} className="text-[1.75rem] leading-tight font-bold tracking-tight outline-none lg:text-[2.1rem]">
        {view.title}
      </h1>
      <p className="mt-3 text-[17px] text-ink-2">{p.lead}</p>

      {p.elsewhere && (
        <a href={p.elsewhere} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block underline">
          GenRank.com에서 이 분야 보기
        </a>
      )}

      {p.discovery && (
        <section className="mt-7" aria-labelledby="daily">
          <h2 id="daily" className="font-bold">오늘의 발견 <span className="ml-1 text-sm font-normal text-ink-3">{date(p.discovery.day)}, 매일 하나씩</span></h2>
          <p className="mt-1.5">{p.discovery.fact}</p>
          <Ride stops={p.discovery.stops} fields={p.discovery.fields} To={To} Field={Field} />
          <a href={p.discovery.at} onClick={(e) => plain(e) && (e.preventDefault(), go(p.discovery!.at))} className="mt-4 inline-block rounded-full bg-ink px-5 py-2.5 font-bold text-white">
            이 길을 지도에서 보기
          </a>
          {!!p.others?.length && (
            <p className="mt-4 text-[15px]">
              <span className="text-ink-3">다른 발견: </span>
              {p.others.map((o, i) => (
                <span key={o.at}>
                  {i > 0 && ", "}
                  <To tag={o} />
                </span>
              ))}
            </p>
          )}
        </section>
      )}

      {p.rides && (
        <div className="mt-6">
          <Ride stops={[p.rides[0].from, ...p.rides.map((r) => r.to)]} fields={p.rides.map((r) => r.field)} To={To} Field={Field} />
          <Send at={view.at} title={view.title} />
          <Connect key={view.at} from={p.rides[p.rides.length - 1].to.at!} name={p.rides[p.rides.length - 1].to.name} label="마지막 역에서 더 이어 가기" go={go} />
        </div>
      )}

      {p.places && (
        <ul className="mt-6 space-y-5">
          {p.places.map(({ field, near }) => (
            <li key={field.at}>
              <Field f={field} /> <span className="ml-1 text-sm text-ink-3">{field.area}</span>
              {near.length > 0 && (
                <p className="mt-1.5">
                  {near.map((t, i) => (
                    <span key={t.name}>
                      {i > 0 && ", "}
                      <To tag={t} />
                    </span>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {p.places && <p className="mt-4 text-sm text-ink-3">노선 이름 아래는 그 분야의 같은 답변에 함께 나온 이름입니다. 원인이나 닮음을 뜻하지는 않습니다.</p>}
      {p.caution && <p className="mt-3 border-l-4 border-mark pl-3 text-[15px]">{p.caution}</p>}

      {!!p.finds?.length && view.kind === "world" && <h2 className="mt-9 font-bold">두 세계에 함께 있는 이름</h2>}
      {!!p.finds?.length && (
        <ul className="mt-6 space-y-4">
          {p.finds.map(({ stop, fields }) => (
            <li key={stop.name}>
              <To tag={stop} className="font-bold" />
              <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {fields.map((f) => (
                  <Field key={f.at} f={f} />
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}

      {view.at.startsWith("/station/") && (
        <>
          <Connect key={view.at} from={view.at} name={view.title} label="다른 이름과 이어 보기" go={go} />
          <Send at={view.at} title={view.title} />
        </>
      )}
      {p.evidence && <Basis key={view.at} e={p.evidence} week={p.week ?? week} />}

      {visited.length > 0 && (
        <section className="mt-8" aria-labelledby="trail">
          <h2 id="trail" className="flex items-center gap-2 font-bold">
            <span className="inline-block size-3.5 rounded-full border-[3px] border-ink bg-mark" aria-hidden="true" /> 가 본 역
          </h2>
          <p className="mt-1.5">
            {visited.slice(0, 8).map((t, i) => (
              <span key={t.at}>
                {i > 0 && ", "}
                <To tag={t} />
              </span>
            ))}
          </p>
        </section>
      )}

      <footer className="mt-10 border-t border-line pt-4 text-sm text-ink-3">
        측정 출처:{" "}
        <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer" className="underline">
          GenRank.com
        </a>{" "}
        ({p.week ?? week} 주). 연결과 배치는 Serendipity의 해석입니다.
        <span className="mt-2 block">
          이 화면의 원본:{" "}
          {p.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ", "}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">
                {s.label}
              </a>
            </span>
          ))}
        </span>
      </footer>
    </aside>
  );
}

/** Stations top to bottom, the track between them in the colour of the field they share. */
function Ride({ stops, fields, To, Field }: { stops: Tag[]; fields: FieldTag[]; To: React.FC<{ tag: Tag; className?: string }>; Field: React.FC<{ f: FieldTag }> }) {
  return (
    <ol className="ride mt-3">
      {stops.map((s, i) => (
        <li key={s.name} style={fields[i] ? { ["--track" as string]: fields[i].color } : undefined}>
          <To tag={s} className="text-lg font-bold" />
          {fields[i] && (
            <div className="py-2">
              <Field f={fields[i]} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

function Connect({ from, name, label, go }: { from: string; name: string; label: string; go: Go }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-6 mr-2 rounded-full border-2 border-ink px-4 py-2 font-bold">
        {label}
      </button>
    );
  return (
    <div className="mt-7">
      <p className="mb-2 font-bold">{name}에서 어디까지 이어 볼까요?</p>
      <SearchBox go={(at) => go(`/path/${from.split("/")[2]}/${at.split("/")[2]}`)} stationsOnly autoFocus label="이어 볼 이름" />
    </div>
  );
}

/** Hands the place on: the share sheet of a phone, or the link where there is none. The picture is drawn from the same map. */
function Send({ at, title }: { at: string; title: string }) {
  const [said, setSaid] = useState("");
  const send = async () => {
    const url = window.location.origin + at;
    try {
      if (navigator.share) await navigator.share({ title: `${title} | Serendipity`, url });
      else {
        await navigator.clipboard.writeText(url);
        setSaid("주소를 복사했습니다.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setSaid(`복사하지 못했습니다. 주소: ${url}`);
    }
  };
  return (
    <>
      <button type="button" onClick={send} className="mt-6 mr-3 rounded-full border-2 border-ink px-4 py-2 font-bold">
        공유하기
      </button>
      <a href={`/og?at=${encodeURIComponent(at)}`} download="serendipity.png" className="inline-block py-2 underline">
        그림으로 저장
      </a>
      <p role="status" className="mt-2 text-sm text-ink-3 empty:hidden">{said}</p>
    </>
  );
}

const date = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`;

function Basis({ e, week }: { e: Evidence; week: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="mt-8 border-t border-line pt-4" onToggle={(x) => setOpen(x.currentTarget.open)}>
      <summary className="cursor-pointer font-bold">GenRank 측정값 보기</summary>
      <p className="mt-2 text-sm text-ink-3">{week} 주 순위와 최근 4주 동안 이 이름이 나온 AI 답변 수입니다.</p>
      <ul className="mt-3 space-y-3 text-[15px]">
        {e.rows.map((r) => (
          <li key={r.key}>
            <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline">
              {r.label}
            </a>{" "}
            {r.rank}위, 답변 {r.answers}건
            {r.near.length > 0 && <span className="block text-sm text-ink-3">함께 언급: {r.near.map((n) => `${n.name} ${n.answers}건`).join(", ")}</span>}
          </li>
        ))}
      </ul>
      {open && e.thing && <RankTrend thing={e.thing} fields={e.rows.slice(0, 5).map((r) => ({ key: r.key, label: r.label }))} />}
    </details>
  );
}
