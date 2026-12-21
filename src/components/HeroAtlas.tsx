import type { TopField } from "@/lib/engine/types";

/** Decorative chart behind the hero: the same rings and sectors the explorer uses, with one path drawn on load. */
export function HeroAtlas({ tops }: { tops: TopField[] }) {
  const R = 380;
  const n = Math.max(1, tops.length);
  const stars = [
    { r: 125, a: -1.25 }, { r: 215, a: -0.7 }, { r: 300, a: 0.6 }, { r: 250, a: 1.6 }, { r: 330, a: 2.5 }, { r: 170, a: 3.4 }, { r: 350, a: 4.3 }, { r: 260, a: 5.2 },
  ];
  const p = (r: number, a: number) => [r * Math.cos(a), r * Math.sin(a)] as const;
  const [x1, y1] = p(125, -1.25);
  const [x2, y2] = p(215, -0.7);
  const [x3, y3] = p(320, -0.2);
  return (
    <svg viewBox="-430 -430 860 860" className="h-full w-full" aria-hidden="true">
      {[0.25, 0.6, 1].map((k) => (
        <circle key={k} r={70 + k * (R - 100)} fill="none" stroke="var(--color-line-soft)" />
      ))}
      {tops.map((t, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        const lx = (R + 22) * Math.cos(a);
        const ly = (R + 22) * Math.sin(a);
        const deg = (a * 180) / Math.PI + 90;
        const flip = deg > 90 && deg < 270;
        return (
          <g key={t.key}>
            <line x1={60 * Math.cos(a - Math.PI / n)} y1={60 * Math.sin(a - Math.PI / n)} x2={R * Math.cos(a - Math.PI / n)} y2={R * Math.sin(a - Math.PI / n)} stroke="var(--color-line-soft)" strokeDasharray="2 6" />
            <text x={lx} y={ly} fontSize={12} fill="var(--color-ink-3)" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${flip ? deg + 180 : deg} ${lx} ${ly})`}>
              {t.label}
            </text>
          </g>
        );
      })}
      {stars.map((s, i) => {
        const [x, y] = p(s.r, s.a);
        return <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 5 : 3.5} fill={i % 2 ? "var(--color-violet)" : "var(--color-blue)"} opacity={0.8} />;
      })}
      <path
        d={`M0,0 Q${x1 * 0.4 - 30},${y1 * 0.6} ${x1},${y1} Q${(x1 + x2) / 2 + 20},${(y1 + y2) / 2 - 30} ${x2},${y2} Q${(x2 + x3) / 2 + 30},${(y2 + y3) / 2 - 10} ${x3},${y3}`}
        fill="none"
        stroke="var(--color-amber)"
        strokeWidth={2.4}
        strokeLinecap="round"
        className="path-draw"
        style={{ ["--len" as string]: 700 }}
      />
      <circle r={9} fill="var(--color-amber)" />
      <circle r={17} fill="none" stroke="var(--color-amber)" strokeOpacity={0.5} />
      <circle cx={x3} cy={y3} r={6} fill="var(--color-amber)" />
    </svg>
  );
}
