import { describe, expect, it } from "vitest";
import { Atlas } from "@/lib/atlas/atlas";
import { josa } from "@/lib/engine/josa";
import { findOnMap } from "@/lib/map/find";
import { crossing } from "@/lib/map/geometry";
import { findPath } from "@/lib/map/path";
import { pairKey, planNetwork } from "@/lib/map/plan";
import { joinQuality, joinsBetween } from "@/lib/map/quality";
import { viewAt } from "@/lib/map/views";
import { data, small } from "./fixture";

const at = (atlas: Atlas, ...path: string[]) => viewAt(atlas, {}, path, "2026-12-22");

describe("connection quality", () => {
  const atlas = small();
  const q = (id: string, a: string, b: string, over = {}) => joinQuality(atlas, { ...atlas.data.things[id], ...over }, a, b);

  it("the side with fewer answers decides how far a join is trusted", () => {
    const thin = q("x", "a1", "b1", { in: { a1: [1, 400], b1: [2, 2] } });
    expect(thin.trust).toBeLessThan(q("x", "a1", "b1").trust);
  });
  it("a name that is everywhere explains less than one in two fields", () => {
    expect(q("hub", "a1", "b1").rare).toBeLessThan(q("x", "a1", "b1").rare);
  });
  it("a name nobody else keeps company with is worth half", () => {
    expect(q("x", "a1", "b1", { near: { a1: [], b1: [] } }).grounded).toBe(0.5);
  });
  it("sister fields are nearer than fields of two areas", () => {
    expect(q("hub", "a1", "a2").distance).toBeLessThan(1);
    expect(atlas.tax.novelty("a1", "a2")).toBeLessThan(atlas.tax.novelty("a1", "b1"));
  });
  it("being listed in a directory of brands is not a find", () => {
    const d = structuredClone(data);
    d.fields["orgs-brands"] = { ko: "브랜드", parent: "c", level: 2, top: [] };
    const a = new Atlas(d);
    const t = { ...d.things.x, in: { a1: [1, 40], "orgs-brands": [2, 30] }, near: { a1: [["a", "a", 1]], "orgs-brands": [["a", "a", 1]] } } as (typeof d.things)[string];
    expect(joinQuality(a, t, "a1", "orgs-brands").sense).toBeLessThan(0.5);
  });
  it("ranks joins between two parts of the tree", () => {
    expect(joinsBetween(atlas, "a", "b").map((j) => j.id)).toEqual(["x", "hub"]);
  });
});

describe("views", () => {
  it("a station shows each line it is on, what comes with it there, and where one is", () => {
    const v = at(small(), "station", "x-slug")!;
    expect(v.panel.places!.map((p) => [p.field.name, p.near.map((n) => n.name)])).toEqual([["등산로", ["한라산"]], ["음악", ["봄노래"]]]);
    expect(v.crumbs.map((c) => c.at)).toEqual(["/area/a", "/line/a1"]);
    expect(v.stops.find((s) => s.name === "한라산")).toMatchObject({ transfer: false, at: "/station/a-only" });
    expect(v.stops.find((s) => s.name === "올레길")).toMatchObject({ transfer: true, at: null });
  });
  it("keeps ranks and counts inside the evidence", () => {
    const v = at(small(), "station", "x-slug")!;
    expect(v.panel.evidence!.rows[0]).toMatchObject({ rank: 1, answers: 40 });
    const { evidence: _, ...rest } = v.panel;
    expect(JSON.stringify(rest)).not.toMatch(/[0-9]+(위|건)/);
  });
  it("warns when a name is barely mentioned on one side", () => {
    expect(at(small(), "station", "hub")!.panel.caution).toContain("웹툰");
    expect(at(small(), "station", "x-slug")!.panel.caution).toBeUndefined();
  });
  it("branches a line only at names it shares", () => {
    const v = at(small(), "line", "a1")!;
    expect(v.stops.filter((s) => s.transfer).map((s) => s.name).sort()).toEqual(["올레길", "포털"]);
    expect(v.lines.filter((l) => l.at).every((l) => l.points.length === 2)).toBe(true);
  });
  it("does not make up places", () => {
    for (const p of [["line", "a"], ["line", "nope"], ["station", "nope"], ["station"], ["area", "__proto__"], ["path", "x-slug"], ["path", "x-slug", "x-slug"], ["elsewhere", "x"]]) expect(at(small(), ...p), p.join("/")).toBeNull();
  });
});

describe("a way between two names", () => {
  it("rides a shared field, or changes where a name is in both", () => {
    expect(findPath(small(), "a-only", "x")).toEqual([{ field: "a1", from: "a-only", to: "x" }]);
    const rides = findPath(small(), "a-only", "c-2")!;
    expect(rides[0].from).toBe("a-only");
    expect(rides[rides.length - 1].to).toBe("c-2");
    rides.slice(1).forEach((r, i) => expect(r.from).toBe(rides[i].to));
    const { things } = small().data;
    for (const r of rides) for (const id of [r.from, r.to]) expect(things[id].in[r.field]).toBeDefined();
  });
  it("says so when there is none", () => {
    expect(findPath(small(), "d-only", "x")).toBeNull();
    const v = at(small(), "path", "d-only", "x-slug")!;
    expect(v.lines).toEqual([]);
    expect(v.panel.lead).toContain("찾지 못했습니다");
  });
});

describe("search", () => {
  it("finds names and fields, and offers look-alikes when nothing fits", () => {
    const atlas = small();
    expect(findOnMap(atlas, "올레길").stations[0].name).toBe("올레길");
    expect(findOnMap(atlas, "음악").lines[0].at).toBe("/line/b1");
    expect(findOnMap(atlas, "한라삼")).toMatchObject({ near: true, stations: [{ name: "한라산" }] });
    expect(findOnMap(atlas, "zzqx")).toEqual({ stations: [], lines: [], near: false });
    expect(findOnMap(atlas, " !? ")).toEqual({ stations: [], lines: [], near: false });
  });
});

describe("drawing", () => {
  it("draws the same map for the same week, and crosses the lines that share a name", () => {
    const wanted = new Map([[pairKey("p", "q"), 1], [pairKey("q", "r"), 1]]);
    const run = () => planNetwork(["p", "q", "r"], wanted, { steps: 2500 });
    expect(run()).toEqual(run());
    const { lines } = run();
    const meets = (a: string, b: string) => lines[a].slice(1).some((q, i) => lines[b].slice(1).some((s, j) => crossing(lines[a][i], q, lines[b][j], s)));
    expect([meets("p", "q"), meets("q", "r")]).toEqual([true, true]);
  });
});

describe("particles", () => {
  it("follow the final consonant", () => {
    expect([josa("니체", "과/와"), josa("이우환", "과/와"), josa("Velog", "을/를")]).toEqual(["니체와", "이우환과", "Velog를"]);
  });
});
