"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadTrips, removeTrip, setDone, type Trip } from "./log";

export function TripLog({ total }: { total: number }) {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  useEffect(() => setTrips(loadTrips()), []);
  if (!trips) return <p className="mt-6 text-ink-2">기록을 여는 중</p>;
  if (!trips.length)
    return (
      <div className="mt-6 border-2 border-ink bg-sign p-5">
        <p>아직 기록이 없습니다. 하나를 고르고 “이걸로 정하기”를 누르면 여기에 남습니다.</p>
        <Link href="/" className="mt-4 inline-block bg-ink px-5 py-2.5 font-bold text-white">
          찾으러 가기
        </Link>
      </div>
    );
  const been = new Set(trips.filter((t) => t.done).flatMap((t) => t.fields)).size;
  const refresh = () => setTrips(loadTrips());
  return (
    <>
      <p className="mt-4 text-lg">
        해 본 것 <b>{trips.filter((t) => t.done).length}개</b>, 만나 본 분야 <b>{been}</b> / {total}
      </p>
      <ul className="mt-5">
        {trips.map((t) => (
          <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-line py-4">
            <div className="min-w-0 flex-1 basis-60">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={(e) => {
                    setDone(t.id, e.target.checked);
                    refresh();
                  }}
                  className="mt-1.5 h-5 w-5 accent-ink"
                />
                <span>
                  <b className={`text-lg ${t.done ? "line-through" : ""}`}>{t.plan}</b>
                  <span className="block text-sm text-ink-2">
                    {t.day} · {t.names.join(" → ")}
                  </span>
                </span>
              </label>
            </div>
            <div className="flex flex-wrap gap-4 text-[15px]">
              {t.done && (
                <Link href={`/route?f=${t.fields[t.fields.length - 1]}&n=3`} className="py-1 font-bold underline">
                  여기서 또 찾기
                </Link>
              )}
              <a href={t.action} target="_blank" rel="noopener noreferrer" className="py-1 underline">
                찾아보기
              </a>
              <Link href={t.href} className="py-1 underline">
                이유 보기
              </Link>
              <button
                type="button"
                className="py-1 underline"
                onClick={() => {
                  removeTrip(t.id);
                  refresh();
                }}
              >
                지우기
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
