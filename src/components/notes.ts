"use client";

export interface Note {
  id: string;
  title: string;
  fields: string[];
  path: string[];
  url: string;
  savedAt: string;
  sample?: boolean;
}

const KEY = "serendipity.notes.v1";

export function loadNotes(): Note[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Note[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Notes live only in this browser (localStorage); nothing is sent to a server. */
export function saveNote(n: Note) {
  const notes = loadNotes().filter((x) => x.id !== n.id);
  notes.unshift(n);
  localStorage.setItem(KEY, JSON.stringify(notes.slice(0, 100)));
}

export function removeNote(id: string) {
  localStorage.setItem(KEY, JSON.stringify(loadNotes().filter((x) => x.id !== id)));
}
