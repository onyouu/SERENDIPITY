import { describe, expect, it } from "vitest";
import { Atlas } from "@/lib/atlas/atlas";
import { buildAtlas } from "@/lib/atlas/build";
import { rankHistory } from "@/lib/engine/history";
import { newTransfers } from "@/lib/engine/highlights";
import { calendarFile } from "@/lib/engine/calendar";
import { actionFor } from "@/lib/engine/actions";
import type { EntityOverviewResponse } from "@/lib/genrank/schemas";
import { data, small } from "./fixture";

const categories = { categories: ["p", "a", "b"].map((key) => ({ key, name_ko: key.toUpperCase(), level: key === "p" ? 1 : 2, parent_key: key === "p" ? null : "p" })) };
const node = (id: string, rank: number, answers: number, name = id) => ({ id, slug: `${id}-s`, name, rank, answers });
const graph = (key: string, nodes: ReturnType<typeof node>[], edges: Array<{ a: string; b: string; answers: number }> = []) => ({ category: { key }, window: { from_week: "2026-11-29", to_week: "2026-12-20" }, nodes, edges });
const base = { categories, models: { models: [{ model_id: "m", name: "M" }] }, week: "2026-12-20" };

describe("building the atlas", () => {
  const a = graph("a", [node("x", 1, 5), node("solo", 2, 9), node("once", 3, 4), node("same", 4, 5, "해밀턴 (동명)")], [{ a: "x", b: "solo", answers: 3 }]);
  const b = graph("b", [node("x", 7, 2), node("once", 8, 1), node("same", 9, 5, "해밀턴 (동명)")]);

  it("keeps things with two answers in two fields, and only those", () => {
    const r = buildAtlas({ ...base, graphs: [a, b, graph("p", [])] });
    expect(Object.keys(r.things)).toEqual(["x"]);
    expect(r.things.x.in).toEqual({ a: [1, 5], b: [7, 2] });
    expect(r.things.x.near.a).toEqual([["solo-s", "solo", 3]]);
    expect(r.fields.p.top).toBeUndefined();
    expect(r.window).toEqual({ from: "2026-11-29", to: "2026-12-20" });
  });
  it("lists what is new since the previous week, but not in fields that were not read then", () => {
    const before = buildAtlas({ ...base, week: "2026-12-13", graphs: [graph("a", [node("solo", 1, 9)]), b] });
    expect(buildAtlas({ ...base, graphs: [a, b], previous: before }).fresh).toEqual([["x", "a"], ["x", "b"]]);
    const onlyA = buildAtlas({ ...base, week: "2026-12-13", graphs: [graph("a", [node("solo", 1, 9)])] });
    expect(buildAtlas({ ...base, graphs: [a, b], previous: onlyA }).fresh).toEqual([["x", "a"]]);
  });
});

describe("what is new on the first screen", () => {
  it("names each thing once, the best answered first, and nothing in the first edition", () => {
    expect(newTransfers(small(), 5)).toEqual([]);
    const next = structuredClone(data);
    next.fresh = [["y", "b1"], ["x", "b1"], ["x", "a1"], ["gone", "a1"]];
    expect(newTransfers(new Atlas(next), 5).map((x) => [x.id, x.field, x.rank])).toEqual([["x", "a1", 1], ["y", "b1", 3]]);
  });
});

describe("rank history", () => {
  it("leaves out weeks computed under another major version of the method", () => {
    const p = (week_start: string, methodology_version: string, rank: number | null) => ({ week_start, methodology_version, rank });
    const o = { entity: { id: "x", name: "x" }, trend: [{ category: { key: "a" }, points: [p("2026-12-20", "7.2", 3), p("2026-11-29", "4.3", 9), p("2026-12-06", "7.0", 5), p("2026-12-13", "7.1", null)] }] } as EntityOverviewResponse;
    expect(rankHistory(o)).toEqual([{ field: "a", points: [{ week: "2026-12-06", rank: 5 }, { week: "2026-12-20", rank: 3 }] }]);
  });
});

describe("what to do at the end", () => {
  it("follows the kind of field", () => {
    expect(actionFor("content-music-kpop", "아이유")).toMatchObject({ plan: "아이유 한 곡 듣기" });
    expect(actionFor("places-cultural", "경복궁").href).toContain("map.naver.com");
    expect(actionFor("content-film-japanese", "너의 이름은. (2016년 애니메이션 영화)").plan).toBe("너의 이름은. 보기");
  });
  it("writes a calendar file that other apps accept", () => {
    const f = calendarFile({ title: "템플스테이, 하루; 해 보기", day: "2026-12-31", url: "https://x.test/trip?p=1", note: "가\n나".repeat(30), stamp: new Date("2026-12-22T00:00:00Z") });
    expect(f).toContain("SUMMARY:템플스테이\\, 하루\\; 해 보기");
    expect(f).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101");
    for (const l of f.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});
