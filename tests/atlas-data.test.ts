import { describe, expect, it } from "vitest";
import data from "../data/atlas.json";
import plansJson from "../data/plans.json";
import { Atlas } from "@/lib/atlas/atlas";
import type { AtlasData } from "@/lib/atlas/types";
import { matchSeed } from "@/lib/engine/seed";
import { discoveries, discoveryOfTheDay } from "@/lib/map/discovery";
import { crossings, dist } from "@/lib/map/geometry";
import { placeLabels } from "@/lib/map/labels";
import type { MapView } from "@/lib/map/types";
import { MOST_STOPS, viewAt, type Plans } from "@/lib/map/views";

/** Holds for whichever week is committed: the weekly update runs these before it is merged. */
const atlas = new Atlas(data as unknown as AtlasData);
const plans = plansJson as unknown as Plans;
const at = (...path: string[]) => viewAt(atlas, plans, path, "2026-12-22")!;
const areas = Object.keys(plans).filter((k) => !atlas.isField(k));
const levels = () => [at(), ...areas.map((k) => at("area", k))];

describe("the committed atlas", () => {
  it("is large enough to travel on, and far from the whole index", () => {
    expect(atlas.lineKeys().length).toBeGreaterThan(450);
    expect(atlas.fieldKeys().length).toBeGreaterThan(200);
    const things = Object.values(atlas.data.things);
    expect(things.filter((t) => Object.keys(t.in).length > 1).length).toBeGreaterThan(700);
    expect(things.length).toBeLessThan(10000);
  });
  it("only names fields it has", () => {
    for (const t of Object.values(atlas.data.things)) for (const f of Object.keys(t.in)) expect(atlas.isField(f)).toBe(true);
  });
});

describe("maps of the committed atlas", () => {
  it("has a map for every group of fields, and every line on it leads somewhere", () => {
    const missing = levels().flatMap((v) => v.lines.map((l) => l.at!)).filter((a) => !at(...a.split("/").filter(Boolean)));
    expect(missing).toEqual([]);
    const reached = new Set(levels().flatMap((v) => v.lines.map((l) => l.at)));
    expect(atlas.lineKeys().filter((k) => !reached.has(`/line/${k}`))).toEqual([]);
  });
  it("puts a transfer only where its lines cross, and only when the name is in both", () => {
    for (const v of levels()) {
      for (const s of v.stops.filter((x) => x.lines.length > 1)) {
        const [a, b] = s.lines.map((i) => v.lines[i]);
        expect(crossings(a.points, b.points).some((p) => dist(p, s.p) < 1), `${v.at} ${s.name}`).toBe(true);
        for (const l of [a, b]) expect(atlas.under(l.key).some((f) => atlas.data.things[s.id].in[f]), `${s.name} on ${l.name}`).toBe(true);
      }
    }
  });
  it("draws only level, upright and 45 degree track", () => {
    for (const v of levels()) {
      for (const l of v.lines) l.points.slice(1).forEach((b, i) => {
        const [dx, dy] = [Math.abs(b[0] - l.points[i][0]), Math.abs(b[1] - l.points[i][1])];
        expect(dx === 0 || dy === 0 || dx === dy, `${v.at} ${l.name}`).toBe(true);
      });
    }
  });
  it("shows a map, not a net: no level draws more than seventy stations", () => {
    for (const v of levels()) expect(v.stops.length, v.at).toBeLessThanOrEqual(MOST_STOPS);
    expect(at().stops.length).toBeGreaterThan(18);
  });
  it("no name covers another at any zoom", () => {
    const hit = (a: number[], b: number[]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    const views: MapView[] = [at(), at("area", "content"), at("line", "products-food-coffee")];
    for (const v of views) {
      for (const k of [0.4, 0.7, 1.2]) {
        const { labels } = placeLabels(v, k, () => 11);
        labels.forEach((a, i) => labels.slice(i + 1).forEach((b) => expect(hit(a.box, b.box), `${a.text} ${b.text}`).toBe(false)));
      }
    }
    // Zooming in reveals names.
    expect(placeLabels(views[0], 1.2, () => 11).labels.length).toBeGreaterThanOrEqual(placeLabels(views[0], 0.4, () => 11).labels.length);
  });
  it("links every view to the GenRank.com pages it is drawn from", () => {
    const views = [...levels(), at("line", "products-food-coffee"), at("station", "템플스테이"), at("path", "템플스테이", "스타벅스")];
    for (const v of views) {
      expect(v.panel.sources.length, v.at).toBeGreaterThan(0);
      expect(new Set(v.panel.sources.map((s) => s.url)).size, v.at).toBe(v.panel.sources.length);
      for (const s of v.panel.sources) expect(s.url).toMatch(/^https:\/\/www\.genrank\.com\/ko-kr\/[ce]\/.+/);
    }
  });
  it("shows names of two worlds on the first map, and other ways to follow", () => {
    const { finds, others, discovery } = at().panel;
    expect(finds).toHaveLength(4);
    for (const f of finds!) expect(f.fields[0].area).not.toBe(f.fields[1].area);
    expect(others).toHaveLength(3);
    expect(others!.map((o) => o.at)).not.toContain(discovery!.at);
  });
  it("has a discovery for every day, across three areas, that opens as a way on the map", () => {
    expect(discoveries(atlas).length).toBeGreaterThan(6);
    for (let d = 1; d <= 14; d++) {
      const x = discoveryOfTheDay(atlas, `2027-01-${String(d).padStart(2, "0")}`)!;
      expect(new Set(x.fields.map((f) => f.area)).size).toBeGreaterThan(1);
      const v = at(...x.at.split("/").filter(Boolean).map(decodeURIComponent));
      expect(v.panel.rides?.length, x.at).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("finding a place by words", () => {
  it("reads a word inside a longer word as something else", () => {
    expect(matchSeed(atlas, "여행")[0].key).not.toBe("products-fashion-luggage");
    expect(matchSeed(atlas, "독서")[0].key).toMatch(/^content-books/);
  });
});
