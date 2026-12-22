import { ImageResponse } from "next/og";
import { getAtlas } from "@/lib/atlas";
import { getView } from "@/lib/map";

export const runtime = "nodejs";

interface Stop {
  label: string;
  color?: string;
  note?: string;
}

/** Share pictures: the way, the line or the station the link is about. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const view = (await getView(q.get("at") ?? "/")) ?? (await getView("/"))!;
  const { panel } = view;
  const title = view.kind === "world" ? "무관해 보이던 것들은 이렇게 이어진다" : view.title;
  let stops: Stop[] = [];
  const ride = panel.discovery ?? (panel.rides && { stops: [panel.rides[0].from, ...panel.rides.map((r) => r.to)], fields: panel.rides.map((r) => r.field) });
  if (ride) stops = ride.stops.map((s, i) => ({ label: s.name, note: ride.fields[i]?.name, color: ride.fields[i]?.color }));
  else if (panel.places) stops = panel.places.slice(0, 4).map((p) => ({ label: p.near[0]?.name ?? "", note: p.field.name, color: p.field.color }));
  else stops = (panel.finds ?? []).slice(0, 4).map((f) => ({ label: f.stop.name, note: f.fields[1].name, color: f.fields[1].color }));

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
                <div style={{ display: "flex", flex: 1, height: 18, background: s.color ?? "transparent" }} />
              </div>
              <div style={{ display: "flex", fontSize: 30, fontWeight: 700, paddingTop: 14, paddingRight: 12, height: 100 }}>{cut(s.label, 18)}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#454c57" }}>
          <span>Serendipity</span>
          <span>출처: GenRank.com ({getAtlas().week} 주)</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
  );
}
