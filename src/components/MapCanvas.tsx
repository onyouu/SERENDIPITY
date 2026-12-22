"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toLine } from "@/lib/map/geometry";
import { LABEL_PX, PLATE_PX, placeLabels } from "@/lib/map/labels";
import type { MapStop, MapView, Point, Tag } from "@/lib/map/types";
import { plain, type Go } from "./Explorer";

interface Camera {
  k: number;
  x: number;
  y: number;
}
interface Box {
  w: number;
  h: number;
}

const PAD = 104; // room for name plates that stand past the end of a line
const READABLE = 0.58;
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

function whole(view: MapView, box: Box): Camera {
  const pad = Math.min(PAD, box.w * 0.09);
  const k = Math.min((box.w - 2 * pad) / view.size[0], (box.h - 2 * Math.min(PAD / 2, pad)) / view.size[1], 1.25);
  return { k, x: (box.w - view.size[0] * k) / 2, y: (box.h - view.size[1] * k) / 2 };
}

/** The whole map when its names can be read, otherwise as tall as the screen with the rest to the side. */
function opening(view: MapView, box: Box): Camera {
  const all = whole(view, box);
  if (box.w > 700) return all;
  const k = Math.max(all.k, Math.min(READABLE, (box.h - 76) / view.size[1]));
  if (k === all.k) return all;
  const middle = view.kind === "line" || view.kind === "path" ? box.w / 2 / k - 40 : view.size[0] / 2;
  return { k, x: box.w / 2 - middle * k, y: (box.h - view.size[1] * k) / 2 };
}

export function MapCanvas({ view, visited, go, origin }: { view: MapView; visited: Tag[]; go: Go; origin: React.RefObject<Point | undefined> }) {
  const frame = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  // Until the frame is measured (and without scripts) the SVG scales itself.
  const base: Box = box ?? { w: 1040, h: 780 };
  const home = useMemo(() => opening(view, base), [view, base.w, base.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const [moved, setMoved] = useState<{ at: string; cam: Camera } | null>(null);
  const cam = moved && moved.at === view.at ? moved.cam : home;
  const [hover, setHover] = useState<number[] | null>(null);
  const live = useRef({ cam, home, view });
  useIsoLayout(() => void (live.current = { cam, home, view }));

  useIsoLayout(() => {
    const el = frame.current!;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Arriving: the new map opens out of the place that was chosen.
  const before = useRef(view.at);
  useIsoLayout(() => {
    if (before.current === view.at) return;
    const deeper = view.up !== null && !before.current.startsWith(view.at);
    before.current = view.at;
    setHover(null);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = origin.current;
    origin.current = undefined;
    svg.current?.animate(
      [{ opacity: 0, transform: `scale(${deeper ? 0.55 : 1.5})`, transformOrigin: o ? `${o[0]}px ${o[1]}px` : "50% 50%" }, { opacity: 1, transform: "none", transformOrigin: o ? `${o[0]}px ${o[1]}px` : "50% 50%" }],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
  }, [view.at]);

  const frameBox = () => ({ w: frame.current!.clientWidth, h: frame.current!.clientHeight });
  const lastJump = useRef(0);
  const jump = useCallback(
    (at: string, p?: Point) => {
      if (Date.now() - lastJump.current < 800) return; // one gesture is one level
      lastJump.current = Date.now();
      go(at, p);
    },
    [go],
  );

  /** Zoom about a point on screen. Past either end it moves to the next level of the map. */
  const zoom = useCallback(
    (factor: number, p: Point, gesture = true) => {
      const { cam: c, home: h, view: v } = live.current;
      if (Date.now() - lastJump.current < 800) return;
      const wantK = c.k * factor;
      if (gesture && factor < 1 && wantK < Math.min(h.k, whole(v, frameBox()).k) * 0.75 && v.up) return jump(v.up);
      const max = Math.max(h.k * 3, 1.6);
      if (gesture && factor > 1 && wantK > max) {
        const m: Point = [(p[0] - c.x) / c.k, (p[1] - c.y) / c.k];
        const stop = v.stops.filter((s) => s.at).sort((a, b) => d2(a.p, m) - d2(b.p, m))[0];
        const near = v.lines.filter((l) => l.at).sort((a, b) => toLine(m, a.points) - toLine(m, b.points))[0];
        if (stop && d2(stop.p, m) < (50 / c.k) ** 2) return jump(stop.at!, p);
        if (near && toLine(m, near.points) < 120 / c.k) return jump(near.at!, p);
      }
      const k = Math.min(max, Math.max(Math.min(h.k, whole(v, frameBox()).k) * 0.7, wantK));
      const next = { k, x: p[0] - ((p[0] - c.x) * k) / c.k, y: p[1] - ((p[1] - c.y) * k) / c.k };
      live.current.cam = next;
      setMoved({ at: v.at, cam: next });
    },
    [jump],
  );
  const pan = useCallback((dx: number, dy: number) => {
    const { cam: c, view: v } = live.current;
    const el = frame.current!;
    // The map can be pushed aside but never lost.
    const keep = (at: number, size: number, room: number) => Math.min(room * 0.6, Math.max(room * 0.4 - size, at));
    const next = { k: c.k, x: keep(c.x + dx, v.size[0] * c.k, el.clientWidth), y: keep(c.y + dy, v.size[1] * c.k, el.clientHeight) };
    live.current.cam = next;
    setMoved({ at: v.at, cam: next });
  }, []);

  const dragged = useRef(false);
  useEffect(() => {
    const el = frame.current!;
    const at = (e: { clientX: number; clientY: number }): Point => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-Math.max(-80, Math.min(80, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0022)), at(e));
      else pan(-(e.deltaX || e.deltaY), 0);
    };
    const fingers = new Map<number, Point>();
    let travel = 0;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button) return;
      if (!fingers.size) {
        travel = 0;
        dragged.current = false;
      }
      fingers.set(e.pointerId, at(e));
    };
    const move = (e: PointerEvent) => {
      const old = fingers.get(e.pointerId);
      if (!old) return;
      const now = at(e);
      if (fingers.size === 1) {
        travel += Math.hypot(now[0] - old[0], now[1] - old[1]);
        if (travel > 6) {
          if (!dragged.current) el.setPointerCapture(e.pointerId);
          dragged.current = true;
          pan(now[0] - old[0], now[1] - old[1]);
        }
      } else {
        dragged.current = true;
        const other = [...fingers].find(([id]) => id !== e.pointerId)![1];
        const spread = (p: Point) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
        zoom(spread(now) / spread(old), [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2]);
        pan((now[0] - old[0]) / 2, (now[1] - old[1]) / 2);
      }
      fingers.set(e.pointerId, now);
    };
    const up = (e: PointerEvent) => void fingers.delete(e.pointerId);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [zoom, pan]);

  const press = (at: string | null) => (e: React.MouseEvent) => {
    if (dragged.current) return e.preventDefault(); // the end of a drag is not a choice
    if (!at || !plain(e)) return;
    e.preventDefault();
    const r = frame.current!.getBoundingClientRect();
    go(at, e.clientX ? [e.clientX - r.left, e.clientY - r.top] : undefined);
  };

  // Text and hit areas are sized for the screen; steps keep them from being laid out on every frame.
  const step = Math.pow(1.12, Math.round(Math.log(cam.k) / Math.log(1.12)));
  const radius = useCallback((transfer: boolean) => Math.max(transfer ? 11 : 8, (transfer ? 6 : 4.5) / step), [step]);
  const { labels, plates } = useMemo(() => placeLabels(view, step, radius), [view, step, radius]);
  const been = useMemo(() => new Set(visited.map((t) => t.at)), [visited]);
  const track = Math.max(12, 5 / step);
  const faded = (lines: number[]) => !!hover && !lines.some((l) => hover.includes(l));
  const centre = (): Point => [base.w / 2, base.h / 2];

  return (
    <div ref={frame} className="map-frame" data-kind={view.kind}>
      <nav aria-label="지금 있는 곳" className="pointer-events-none absolute top-3 left-3 z-10 flex max-w-[85%] flex-wrap items-center gap-x-1 text-[15px] lg:left-5">
        {[...(view.up !== null ? [{ label: "전체 지도", at: "/" }] : []), ...view.crumbs].map((c, i, all) => (
          <span key={c.at} className={`pointer-events-auto items-center gap-1 ${i && i < all.length - 1 ? "hidden sm:flex" : "flex"}`}>
            <a href={c.at} onClick={press(c.at)} className="bg-paper/90 px-1.5 py-1 text-ink-2 underline-offset-4 hover:underline">
              {c.label}
            </a>
            <span aria-hidden="true" className="text-ink-3">/</span>
          </span>
        ))}
        {view.up !== null && <b className="bg-paper/90 px-1.5 py-1">{view.title}</b>}
      </nav>

      <svg
        ref={svg}
        role="group"
        aria-label={`${view.title} 노선도`}
        className="map-svg"
        {...(box ? { width: box.w, height: box.h } : { viewBox: `${-home.x / home.k} ${-home.y / home.k} ${base.w / home.k} ${base.h / home.k}` })}
      >
        <g transform={box ? `translate(${cam.x} ${cam.y}) scale(${cam.k})` : undefined}>
          {view.lines.map((l, i) => (
            <g key={l.key + i} opacity={faded([i]) ? 0.14 : 1} className="fade" onMouseEnter={() => setHover([i])} onMouseLeave={() => setHover(null)} onClick={press(l.at)} style={{ cursor: l.at ? "pointer" : undefined }}>
              <polyline points={l.points.join(" ")} fill="none" stroke={l.color} strokeWidth={track} strokeLinejoin="round" strokeLinecap="round" />
              <polyline points={l.points.join(" ")} fill="none" stroke="transparent" strokeWidth={26 / step} pointerEvents="stroke" />
            </g>
          ))}
          {view.stops.map((s, i) => (
            <Stop key={s.id} stop={s} r={radius(s.transfer) * (s.weight >= 9 ? 1.45 : 1)} hit={20 / step} been={!!s.at && been.has(s.at)} faded={faded(s.lines)} onClick={press(s.at)} onHover={(on) => setHover(on ? s.lines : null)} labelled={labels.some((l) => l.i === i)} />
          ))}
          {plates.map((p) => {
            const l = view.lines[p.i];
            const [x, y, w, h] = p.box;
            const body = (
              <>
                <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={p.color} />
                <text x={x + w / 2} y={y + h / 2} dy="0.35em" textAnchor="middle" fontSize={PLATE_PX / step} fontWeight="700" fill="#fff">
                  {p.text}
                </text>
              </>
            );
            return (
              <g key={`plate${p.i}`} opacity={faded([p.i]) ? 0.14 : 1} className="fade" onMouseEnter={() => setHover([p.i])} onMouseLeave={() => setHover(null)}>
                {l.at ? (
                  <a href={l.at} onClick={press(l.at)} aria-label={`${l.name} 노선으로 들어가기`} className="map-link" draggable={false}>
                    {body}
                  </a>
                ) : (
                  body
                )}
              </g>
            );
          })}
          {/* Drawn last so that no track runs over a name. The station itself is the link. */}
          <g aria-hidden="true">
            {labels.map(({ i, text, box: [x, y, w, h] }) => {
              const s = view.stops[i];
              const big = s.weight >= 9;
              return (
                <text key={s.id} x={x + w / 2} y={y + h / 2} dy="0.35em" textAnchor="middle" opacity={faded(s.lines) ? 0.14 : 1} fontSize={(big ? LABEL_PX + 4 : LABEL_PX) / step} fontWeight={s.weight >= 2 ? 700 : 400} className="fade map-name" onClick={press(s.at)} onMouseEnter={() => setHover(s.lines)} onMouseLeave={() => setHover(null)} style={{ cursor: s.at ? "pointer" : undefined, strokeWidth: 5 / step }}>
                  {text}
                </text>
              );
            })}
          </g>
        </g>
      </svg>

      <div className="absolute right-3 bottom-3 z-10 flex flex-row-reverse overflow-hidden rounded-lg lg:flex-col border border-line bg-paper text-xl lg:right-5 lg:bottom-5">
        <button type="button" className="tool" aria-label="확대" onClick={() => zoom(1.4, centre(), false)}>
          +
        </button>
        <button type="button" className="tool border-line max-lg:border-r lg:border-t" aria-label="축소" onClick={() => zoom(1 / 1.4, centre(), false)}>
          −
        </button>
        <button type="button" className="tool border-line text-[13px] max-lg:border-r lg:border-t" aria-label="지도 전체 보기" onClick={() => setMoved({ at: view.at, cam: whole(view, base) })}>
          맞춤
        </button>
      </div>
    </div>
  );
}

const d2 = (a: Point, b: Point) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

function Stop({ stop: s, r, hit, been, faded, onClick, onHover, labelled }: { stop: MapStop; r: number; hit: number; been: boolean; faded: boolean; onClick: (e: React.MouseEvent) => void; onHover: (on: boolean) => void; labelled: boolean }) {
  const [x, y] = s.p;
  const mark = (
    <>
      <circle cx={x} cy={y} r={Math.max(hit, r)} fill="transparent" />
      <circle cx={x} cy={y} r={r} fill={been ? "var(--color-mark)" : "#fff"} stroke={s.transfer ? "var(--color-ink)" : s.colors[0]} strokeWidth={r * 0.42} className="map-dot" />
      {!labelled && <title>{s.name}</title>}
    </>
  );
  return (
    <g opacity={faded ? 0.14 : 1} className="fade" onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      {s.at ? (
        <a href={s.at} onClick={onClick} aria-label={`${s.name}${s.transfer ? ", 환승역" : ""}${been ? ", 가 본 역" : ""}`} className="map-link" draggable={false}>
          {mark}
        </a>
      ) : (
        mark
      )}
    </g>
  );
}
