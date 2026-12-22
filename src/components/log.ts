"use client";

export interface Trip {
  /** the path itself, so the same trip is never listed twice */
  id: string;
  href: string;
  /** the one thing picked at the end, with what to do */
  plan: string;
  action: string;
  names: string[];
  /** field keys, for the count of lines ridden */
  fields: string[];
  day: string;
  done: boolean;
}

const KEY = "serendipity.trips.v1";

/** Trips live only in this browser. */
export function loadTrips(): Trip[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const store = (list: Trip[]) => localStorage.setItem(KEY, JSON.stringify(list.slice(0, 200)));

export const saveTrip = (t: Trip) => store([t, ...loadTrips().filter((x) => x.id !== t.id)]);
export const removeTrip = (id: string) => store(loadTrips().filter((x) => x.id !== id));
export const setDone = (id: string, done: boolean) => store(loadTrips().map((x) => (x.id === id ? { ...x, done } : x)));
