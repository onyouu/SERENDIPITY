"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadNotes, removeNote, type Note } from "./notes";

export function NotesList() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  useEffect(() => setNotes(loadNotes()), []);
  if (notes === null) return null;
  if (!notes.length)
    return (
      <div className="mt-10 rounded-xl border border-line p-6 text-ink-2">
        <p>아직 저장한 연결이 없습니다. 탐색 중에 아이디어 카드를 만들고 “노트에 저장”을 누르면 여기에 모입니다.</p>
        <Link href="/" className="mt-3 inline-block text-amber underline">
          탐색 시작하기
        </Link>
      </div>
    );
  return (
    <ul className="mt-8 space-y-3">
      {notes.map((n) => {
        const rel = (() => {
          try {
            const u = new URL(n.url);
            return u.pathname + u.search;
          } catch {
            return "/";
          }
        })();
        return (
          <li key={n.id} className="rounded-xl border border-line p-4">
            <Link href={rel} className="serif text-lg hover:text-amber">
              {n.title}
            </Link>
            <p className="mt-1 text-sm text-ink-2">{n.fields.join(" → ")}</p>
            <div className="mt-2 flex items-center justify-between text-xs text-ink-3">
              <span>{new Date(n.savedAt).toLocaleDateString("ko-KR")} 저장{n.sample ? " (샘플 데이터)" : ""}</span>
              <button
                type="button"
                className="hover:text-ink"
                onClick={() => {
                  removeNote(n.id);
                  setNotes(loadNotes());
                }}
              >
                지우기
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
