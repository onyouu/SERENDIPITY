import { ImageResponse } from "next/og";
import { getAtlas } from "@/lib/atlas";
import { routeOfTheDay, today } from "@/lib/engine/highlights";
import { josa } from "@/lib/engine/josa";
import { fieldNode, readPath, stepsOf } from "@/lib/engine/present";

export const runtime = "nodejs";

interface Stop {
  label: string;
  color?: string;
  note?: string;
}

/** Share pictures: the route, the line or the station the link is about. */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const atlas = getAtlas();
  const line = q.get("line");
  const station = q.get("station");
  let title = "좋아하는 걸 적으면, 안 해 본 걸 찾아 줘요.";
  let stops: Stop[] = [];

  if (line && atlas.isField(line)) {
    title = `${atlas.fieldName(line)} 순위`;
    const color = fieldNode(atlas, line).color;
    stops = atlas.top(line).slice(0, 4).map(([, , name, rank]) => ({ label: name, note: `${rank}위`, color }));
  } else if (station && Object.hasOwn(atlas.data.things, station)) {
    const t = atlas.data.things[station];
    title = `${t.name}, 여기에도 있어요`;
    stops = Object.entries(t.in).sort((a, b) => a[1][0] - b[1][0]).slice(0, 4).map(([f, [r]]) => ({ label: atlas.fieldName(f), note: `${r}위`, color: fieldNode(atlas, f).color }));
  } else {
    const hops = readPath(atlas, (q.get("p") ?? "").slice(0, 1200).split("~"));
    const steps = hops ? stepsOf(atlas, hops) : (routeOfTheDay(atlas, today())?.steps ?? []);
    if (hops) title = `${josa(steps[0].from.label, "을/를")} 좋아한다면, ${steps[steps.length - 1].to.label}`;
    if (steps.length) {
      stops = [{ label: steps[0].from.label, note: "좋아하는 분야", color: steps[0].from.color }];
      for (const s of steps.slice(0, 4)) stops.push({ label: s.to.label, note: `${s.via.label}`, color: s.to.color });
    }
  }

  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f3f5f4", color: "#14171c", padding: 64 }}>
        <div style={{ display: "flex", fontSize: 58, fontWeight: 700, lineHeight: 1.25 }}>{cut(title, 34)}</div>
        <div style={{ display: "flex", width: "100%" }}>
          {stops.map((s, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ display: "flex", fontSize: 24, height: 72, alignItems: "flex-end", paddingBottom: 12, paddingRight: 12 }}>{cut(s.note ?? "", 18)}</div>
              <div style={{ display: "flex", alignItems: "center", height: 40 }}>
                <div style={{ display: "flex", width: 40, height: 40, borderRadius: 40, border: "8px solid #14171c", background: "#fff" }} />
                <div style={{ display: "flex", flex: 1, height: 18, background: s.color }} />
              </div>
              <div style={{ display: "flex", fontSize: 30, fontWeight: 700, paddingTop: 14, paddingRight: 12, height: 100 }}>{cut(s.label, 18)}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#454c57" }}>
          <span>Serendipity</span>
          <span>출처: GenRank.com ({atlas.week} 주)</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
  );
}
