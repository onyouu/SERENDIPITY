"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { calendarFile } from "@/lib/engine/calendar";
import { saveTrip } from "./log";

export interface Pick {
  name: string;
  plan: string;
  action: string;
}

function days() {
  const at = (n: number) => new Date(Date.now() + 9 * 3600_000 + n * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const sat = (6 - at(0).getUTCDay() + 7) % 7;
  const out: Array<[string, string]> = [["오늘", iso(at(0))], ["내일", iso(at(1))]];
  if (sat > 1) out.push(["토요일", iso(at(sat))]);
  return out;
}

/** Turns a route into something on a day: pick one, pick when, keep it. */
export function TripPlanner({ picks, path, names, fields }: { picks: Pick[]; path: string[]; names: string[]; fields: string[] }) {
  const [pick, setPick] = useState(0);
  const [day, setDay] = useState("");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [options, setOptions] = useState<Array<[string, string]>>([]);
  // Dates come from the visitor's clock, so they are filled in after the server's part is shown.
  useEffect(() => setOptions(days()), []);
  const href = `/trip?p=${path.join("~")}`;

  const save = () => {
    if (!day) return setMessage("언제 할지 골라 주세요.");
    try {
      saveTrip({ id: path.join("~"), href, plan: picks[pick].plan, action: picks[pick].action, names, fields, day, done: false });
      setSaved(true);
      setMessage(`${picks[pick].plan}, 탑승 기록에 남겼습니다.`);
    } catch {
      setMessage("이 브라우저에는 저장할 수 없습니다. 캘린더 파일로 받아 주세요.");
    }
  };
  const calendar = () => {
    if (!day) return setMessage("언제 할지 골라 주세요.");
    const url = window.location.origin + href;
    const file = calendarFile({ title: picks[pick].plan, day, url, note: `${names.join(" → ")}\n${url}` });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    a.download = "serendipity.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setMessage("캘린더 파일을 받았습니다. 열면 일정에 들어갑니다.");
  };
  const share = async () => {
    const url = window.location.origin + href;
    try {
      if (navigator.share) return await navigator.share({ title: names.join(" → "), url });
      await navigator.clipboard.writeText(url);
      setMessage("주소를 복사했습니다.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage(url);
    }
  };

  const chip = "cursor-pointer border-2 px-3 py-2 has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-mark border-line bg-sign";
  return (
    <div className="border-2 border-ink bg-sign p-4 sm:p-5">
      <fieldset>
        <legend className="font-bold">무엇을 해 볼까요</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {picks.map((p, i) => (
            <label key={p.plan} className={chip}>
              <input type="radio" name="pick" className="sr-only" checked={pick === i} onChange={() => setPick(i)} />
              {p.plan}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="font-bold">언제 할까요</legend>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {options.map(([l, d]) => (
            <label key={d} className={chip}>
              <input type="radio" name="day" className="sr-only" checked={day === d} onChange={() => setDay(d)} />
              {l}
            </label>
          ))}
          <label className="flex items-center gap-2 text-[15px]">
            다른 날
            <input type="date" value={day} min={options[0]?.[1]} onChange={(e) => setDay(e.target.value)} className="border-2 border-line bg-sign px-2 py-1.5" />
          </label>
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="bg-ink px-5 py-2.5 font-bold text-white hover:bg-ink-2">
          이걸로 정하기
        </button>
        <button type="button" onClick={calendar} className="border-2 border-ink px-4 py-2 font-semibold hover:bg-ink hover:text-white">
          캘린더에 넣기
        </button>
        <button type="button" onClick={share} className="border-2 border-ink px-4 py-2 font-semibold hover:bg-ink hover:text-white">
          공유하기
        </button>
      </div>
      <p role="status" className="mt-3 min-h-6 text-[15px]">
        {message} {saved && <Link href="/log" className="underline">기록 보기</Link>}
      </p>
    </div>
  );
}
