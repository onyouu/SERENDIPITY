"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MapView, Point, Tag } from "@/lib/map/types";
import { MapCanvas } from "./MapCanvas";
import { MapPanel } from "./MapPanel";
import { SearchBox } from "./SearchBox";

const VISITED = "serendipity:visited";
const views = new Map<string, Promise<MapView>>();

function load(at: string): Promise<MapView> {
  const known = views.get(at);
  if (known) return known;
  const asked = fetch(`/api/map?at=${encodeURIComponent(at)}`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<MapView>;
  });
  views.set(at, asked);
  // A line that could not be read may be readable a minute later.
  asked.then((v) => v.panel.elsewhere && views.delete(at), () => views.delete(at));
  return asked;
}

const read = (): Tag[] => {
  try {
    return JSON.parse(localStorage.getItem(VISITED) ?? "[]");
  } catch {
    return [];
  }
};

export type Go = (at: string, from?: Point) => void;

/** The map and what is said about the place one is looking at. Moving never reloads the page. */
export function Explorer({ first, week }: { first: MapView; week: string }) {
  const [view, setView] = useState(first);
  const [visited, setVisited] = useState<Tag[]>([]);
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const path = usePathname();
  const origin = useRef<Point | undefined>(undefined);
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(first.at);

  const go = useCallback<Go>((at, from) => {
    origin.current = from;
    // Most places are stored and open at once. A line that is read live takes a moment, so say so.
    const slow = setTimeout(() => setWaiting(true), 400);
    load(at)
      .then(
        () => window.history.pushState(null, "", at),
        () => window.location.assign(at),
      )
      .finally(() => (clearTimeout(slow), setWaiting(false)));
  }, []);

  // The address bar is the state: back, forward and shared links all arrive here.
  useEffect(() => {
    if (same(path, shown.current)) return;
    let stale = false;
    load(path).then(
      (v) => {
        if (stale) return;
        shown.current = v.at;
        setFailed(false);
        setView(v);
        document.title = v.kind === "world" ? "Serendipity: AI가 이어 놓은 세계의 지도" : `${v.title} | Serendipity`;
        title.current?.focus({ preventScroll: true });
        title.current?.closest("aside")?.scrollTo(0, 0); // a new place is read from its name
      },
      () => !stale && setFailed(true),
    );
    return () => void (stale = true);
  }, [path]);

  // Stations one has stood on are filled in on every map, and listed so one can find the way back.
  useEffect(() => {
    let list = read();
    if (view.kind === "station") {
      list = [{ name: view.title, at: view.at }, ...list.filter((t) => t.at !== view.at)].slice(0, 60);
      try {
        localStorage.setItem(VISITED, JSON.stringify(list));
      } catch {
        // private mode: the trail lasts as long as the page
      }
    }
    setVisited(list);
  }, [view]);

  return (
    <div className="explorer">
      <header className="flex items-center gap-3 border-b border-line bg-paper px-4 py-2 lg:absolute lg:top-0 lg:right-0 lg:left-0 lg:z-20 lg:h-16 lg:px-6">
        <h2 className="shrink-0 text-lg font-bold tracking-tight">
          <Link href="/" onClick={(e) => plain(e) && (e.preventDefault(), go("/"))}>
            Serendipity
          </Link>
        </h2>
        <SearchBox go={go} />
        <Link href="/about" className="ml-auto shrink-0 py-2 text-sm text-ink-2 hover:text-ink hover:underline">
          지도 읽는 법
        </Link>
      </header>
      <main className="explorer-main">
        <MapCanvas view={view} visited={visited} go={go} origin={origin} />
        <MapPanel view={view} visited={visited} go={go} week={week} titleRef={title} failed={failed} waiting={waiting} />
      </main>
    </div>
  );
}

/** A click that should stay in the page: new tabs and downloads are left to the browser. */
export const plain = (e: React.MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);

function same(a: string, b: string) {
  try {
    return decodeURIComponent(a) === decodeURIComponent(b);
  } catch {
    return a === b;
  }
}
