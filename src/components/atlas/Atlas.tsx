"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GEdge, GNode, TopField } from "@/lib/engine/types";
import { RADIUS, curve, ringRadius, sectorAngle, type Pt } from "./layout";

export interface AtlasProps {
  nodes: GNode[];
  edges: GEdge[];
  positions: Map<string, Pt>;
  tops: TopField[];
  seedIds: string[];
  seedTop?: string;
  pathIds: string[];
  pathKey: string;
  selectedId?: string;
  onSelect: (id: string) => void;
  onExpand: (id: string) => void;
  className?: string;
}

const VB = RADIUS + 50;

export function Atlas(props: AtlasProps) {
  const { nodes, edges, positions, tops, seedIds, seedTop, pathIds, pathKey, selectedId, onSelect, onExpand } = props;
  const [view, setView] = useState({ x: -VB, y: -VB, w: VB * 2, h: VB * 2 });
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const pathSet = useMemo(() => new Set(pathIds), [pathIds]);
  const pathEdgeIds = useMemo(() => {
    const out = new Set<string>();
    for (let i = 1; i < pathIds.length; i++) {
      const a = pathIds[i - 1];
      const b = pathIds[i];
      const e = edges.find((x) => (x.source === a && x.target === b) || (x.source === b && x.target === a));
      if (e) out.add(e.id);
    }
    return out;
  }, [edges, pathIds]);

  const zoom = useCallback((factor: number, cx = view.x + view.w / 2, cy = view.y + view.h / 2) => {
    setView((v) => {
      const w = Math.min(VB * 4, Math.max(VB * 0.4, v.w * factor));
      const h = (w * v.h) / v.w;
      return { x: cx - ((cx - v.x) * w) / v.w, y: cy - ((cy - v.y) * h) / v.h, w, h };
    });
  }, [view]);

  const reset = () => setView({ x: -VB, y: -VB, w: VB * 2, h: VB * 2 });

  // Keep labels readable on screen: text grows with the zoom-out factor on narrow screens.
  // The viewBox is square and letterboxed, so its scale follows the shorter side of the svg.
  const [pxSide, setPxSide] = useState(1000);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPxSide(Math.min(el.clientWidth || 1000, el.clientHeight || 1000)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ls = Math.min(2.2, Math.max(1, view.w / Math.max(1, pxSide) / 0.86));
  const compact = ls > 1.3;

  // On narrow screens the whole atlas makes labels unreadably small: frame the nodes that are
  // on the map instead (the seed stays in view). "전체 보기" still shows everything.
  useEffect(() => {
    const el = svgRef.current;
    if (!el || el.clientWidth >= 700 || positions.size === 0) return;
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
    for (const p of positions.values()) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    const pad = 60;
    const size = Math.min(VB * 2, Math.max(480, x1 - x0 + pad * 2, y1 - y0 + pad * 2));
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    setView({ x: cx - size / 2, y: cy - size / 2, w: size, h: size });
  }, [positions]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      const px = view.x + ((ev.clientX - r.left) / r.width) * view.w;
      const py = view.y + ((ev.clientY - r.top) / r.height) * view.h;
      zoom(ev.deltaY > 0 ? 1.12 : 1 / 1.12, px, py);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view, zoom]);

  const onPointerDown = (ev: React.PointerEvent) => {
    if ((ev.target as Element).closest("[data-node]")) return;
    drag.current = { x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y, moved: false };
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
  };
  const onPointerMove = (ev: React.PointerEvent) => {
    const d = drag.current;
    const el = svgRef.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    const dx = ((ev.clientX - d.x) / r.width) * view.w;
    const dy = ((ev.clientY - d.y) / r.height) * view.h;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    setView((v) => ({ ...v, x: d.vx - dx, y: d.vy - dy }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const onKey = (ev: React.KeyboardEvent) => {
    const step = view.w * 0.08;
    if (ev.key === "+" || ev.key === "=") zoom(1 / 1.2);
    else if (ev.key === "-") zoom(1.2);
    else if (ev.key === "0") reset();
    else if (ev.key === "ArrowLeft") setView((v) => ({ ...v, x: v.x - step }));
    else if (ev.key === "ArrowRight") setView((v) => ({ ...v, x: v.x + step }));
    else if (ev.key === "ArrowUp") setView((v) => ({ ...v, y: v.y - step }));
    else if (ev.key === "ArrowDown") setView((v) => ({ ...v, y: v.y + step }));
    else return;
    ev.preventDefault();
  };

  // Path drawn as one polyline of curves so it animates as a single stroke.
  const pathD = useMemo(() => {
    const pts = pathIds.map((id) => positions.get(id)).filter((p): p is Pt => !!p);
    if (pts.length < 2) return "";
    const segs = pts.slice(1).map((p, i) => curve(pts[i], p).replace(/^M\S+\s/, ""));
    return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} ${segs.join(" ")}`;
  }, [pathIds, positions]);
  const pathLen = useMemo(() => {
    let l = 0;
    for (let i = 1; i < pathIds.length; i++) {
      const a = positions.get(pathIds[i - 1]);
      const b = positions.get(pathIds[i]);
      if (a && b) l += Math.hypot(b.x - a.x, b.y - a.y) * 1.15;
    }
    return Math.ceil(l) + 20;
  }, [pathIds, positions]);

  const rings = [
    { n: 0.25, label: "가까운 분야" },
    { n: 0.6, label: "이웃 분야" },
    { n: 1, label: "먼 분야" },
  ];
  const seedSet = new Set(seedIds);

  return (
    <div className={props.className ?? "relative h-full w-full"}>
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        className="h-full w-full touch-none select-none"
        role="group"
        aria-roledescription="지도"
        aria-label="탐색 지도: 가운데가 시작 분야, 바깥 고리일수록 분류 체계에서 먼 분야입니다."
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {/* chart furniture: rings = taxonomy distance, spokes = top-level fields */}
        <g aria-hidden="true">
          {rings.map((r) => (
            <g key={r.n}>
              <circle r={ringRadius(r.n)} fill="none" stroke="var(--color-line-soft)" strokeWidth={1} />
              <text x={6} y={-ringRadius(r.n) - 6} className="atlas-label" fontSize={11 * ls} fill="var(--color-ink-3)">
                {r.label}
              </text>
            </g>
          ))}
          {tops.map((t) => {
            const a = sectorAngle(t.key, tops, seedTop);
            const half = Math.PI / Math.max(1, tops.length);
            const edgeA = a - half;
            const lx = (RADIUS + 22) * Math.cos(a);
            const ly = (RADIUS + 22) * Math.sin(a);
            const deg = (a * 180) / Math.PI + 90;
            const flip = deg > 90 && deg < 270;
            return (
              <g key={t.key}>
                <line x1={60 * Math.cos(edgeA)} y1={60 * Math.sin(edgeA)} x2={RADIUS * Math.cos(edgeA)} y2={RADIUS * Math.sin(edgeA)} stroke="var(--color-line-soft)" strokeWidth={1} strokeDasharray="2 6" />
                <text x={lx} y={ly} fontSize={12 * Math.min(ls, 1.6)} textAnchor="middle" dominantBaseline="middle" fill={t.key === seedTop ? "var(--color-amber)" : "var(--color-ink-3)"} transform={`rotate(${flip ? deg + 180 : deg} ${lx} ${ly})`}>
                  {t.label}
                </text>
              </g>
            );
          })}
        </g>

        {/* relations */}
        <g aria-hidden="true">
          {edges.map((e) => {
            const a = positions.get(e.source);
            const b = positions.get(e.target);
            if (!a || !b || pathEdgeIds.has(e.id)) return null;
            const near = hover && (e.source === hover || e.target === hover);
            return (
              <path
                key={e.id}
                d={curve(a, b)}
                fill="none"
                stroke={e.type === "CO_MENTIONED_WITH" ? "var(--color-violet)" : "var(--color-blue)"}
                strokeOpacity={near ? 0.75 : 0.18 + 0.3 * e.weight}
                strokeWidth={near ? 1.6 : 0.6 + e.weight}
                strokeDasharray={e.type === "RANKED_IN" ? "3 4" : undefined}
              />
            );
          })}
          {pathD && (
            <path
              key={pathKey}
              d={pathD}
              fill="none"
              stroke="var(--color-amber)"
              strokeWidth={2.6}
              strokeLinecap="round"
              className="path-draw"
              style={{ ["--len" as string]: pathLen }}
            />
          )}
        </g>

        {/* nodes */}
        <g>
          {nodes.map((n) => {
            const p = positions.get(n.id);
            if (!p || (n.kind !== "category" && n.kind !== "entity")) return null;
            const isSeed = seedSet.has(n.id);
            const onPath = pathSet.has(n.id);
            const selected = selectedId === n.id;
            const showLabel = n.kind === "category" || onPath || selected || hover === n.id;
            const color = isSeed ? "var(--color-amber)" : n.kind === "category" ? "var(--color-blue)" : "var(--color-violet)";
            const r = isSeed ? 9 : n.kind === "category" ? 6 : 4 + Math.min(3, Math.log10(1 + (n.mentions ?? 0)));
            return (
              <g
                key={n.id}
                data-node={n.id}
                transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
                className="node-arrive cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${n.kind === "category" ? "분야" : "대상"} ${n.label}${onPath ? ", 발견 경로 위" : ""}`}
                aria-pressed={selected}
                onClick={() => onSelect(n.id)}
                onDoubleClick={() => onExpand(n.id)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    onSelect(n.id);
                  }
                }}
                onPointerEnter={() => setHover(n.id)}
                onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
              >
                <circle r={18} fill="transparent" />
                {isSeed && <circle r={16} fill="none" stroke="var(--color-amber)" strokeOpacity={0.5} />}
                {(selected || onPath) && !isSeed && <circle r={r + 5} fill="none" stroke={onPath ? "var(--color-amber)" : "var(--color-ink)"} strokeWidth={1.2} />}
                {n.kind === "category" && !isSeed ? (
                  <path d={star(r + 1)} fill={onPath ? "var(--color-amber)" : color} />
                ) : (
                  <circle r={r} fill={onPath && !isSeed ? "var(--color-amber)" : color} />
                )}
                {showLabel && (
                  <text
                    y={isSeed ? 30 * ls : -r - 7}
                    textAnchor="middle"
                    fontSize={(isSeed ? 15 : n.kind === "category" ? 12.5 : 11.5) * ls}
                    fontWeight={isSeed || onPath ? 600 : 400}
                    fill={onPath || isSeed ? "var(--color-ink)" : "var(--color-ink-2)"}
                    className="atlas-label"
                  >
                    {n.label.length > (compact && !onPath && !isSeed ? 9 : 16) ? `${n.label.slice(0, compact && !onPath && !isSeed ? 8 : 15)}…` : n.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="absolute right-3 bottom-3 flex flex-col gap-1" role="group" aria-label="지도 확대와 이동">
        {[
          { l: "+", a: () => zoom(1 / 1.25), t: "확대" },
          { l: "−", a: () => zoom(1.25), t: "축소" },
          { l: "⤢", a: reset, t: "전체 보기" },
        ].map((b) => (
          <button
            key={b.t}
            type="button"
            onClick={b.a}
            aria-label={b.t}
            title={b.t}
            className="h-9 w-9 rounded-md border border-line bg-surface/90 text-ink-2 hover:text-ink"
          >
            {b.l}
          </button>
        ))}
      </div>
    </div>
  );
}

function star(r: number) {
  const k = r * 0.38;
  return `M0,${-r * 1.5} L${k},${-k} L${r * 1.5},0 L${k},${k} L0,${r * 1.5} L${-k},${k} L${-r * 1.5},0 L${-k},${-k} Z`;
}

