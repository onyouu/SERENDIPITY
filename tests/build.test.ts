import { describe, expect, it } from "vitest";
import { buildAtlas } from "@/lib/atlas/build";
import { rankHistory } from "@/lib/engine/history";
import type { EntityOverviewResponse } from "@/lib/genrank/schemas";

const categories = { categories: ["p", "a", "b"].map((key) => ({ key, name_ko: key.toUpperCase(), level: key === "p" ? 1 : 2, parent_key: key === "p" ? null : "p" })) };
const node = (id: string, rank: number, answers: number, name = id) => ({ id, slug: `${id}-s`, name, rank, answers });
const graph = (key: string, nodes: ReturnType<typeof node>[], edges: Array<{ a: string; b: string; answers: number }> = []) => ({ category: { key }, window: { from_week: "2026-11-29", to_week: "2026-12-20" }, nodes, edges });
const base = { categories, models: { models: [{ model_id: "m", name: "M" }] }, week: "2026-12-20" };

describe("building the atlas", () => {
  const a = graph("a", [node("x", 1, 5), node("solo", 2, 9), node("once", 3, 4), node("same", 4, 5, "해밀턴 (동명)")], [{ a: "x", b: "solo", answers: 3 }]);
  const b = graph("b", [node("x", 7, 2), node("once", 8, 1), node("same", 9, 5, "해밀턴 (동명)")]);

  it("keeps transfers and the best known names of each field, and leaves namesakes and single answers out", () => {
    const r = buildAtlas({ ...base, graphs: [a, b, graph("p", [])] });
    expect(Object.keys(r.things)).toEqual(["x", "solo", "once"]);
    expect(r.fields.a.top).toEqual(["x", "solo", "once"]);
    expect(r.things.once.in).toEqual({ a: [3, 4] });
    expect(r.things.x.in).toEqual({ a: [1, 5], b: [7, 2] });
    expect(r.things.x.near.a).toEqual([["solo-s", "solo", 3]]);
    expect(r.things.solo.near.a).toEqual([["x-s", "x", 3]]);
    expect(r.fields.p.top).toBeUndefined();
    expect(r.window).toEqual({ from: "2026-11-29", to: "2026-12-20" });
  });
  it("has every category GenRank.com asks about, read or not", () => {
    const more = { categories: [...categories.categories, { key: "c", name_ko: "C", level: 2, parent_key: "p", questions: 3 }, { key: "d", name_ko: "D", level: 2, parent_key: "p", questions: 0 }] };
    const r = buildAtlas({ ...base, categories: more, graphs: [a] });
    expect(Object.keys(r.fields).sort()).toEqual(["a", "c", "p"]);
    expect(r.fields.c.top).toBeUndefined();
  });
  it("puts names that come in pairs before names that are merely famous", () => {
    const g = graph("a", [node("me", 1, 10), node("star", 2, 400), node("twin", 3, 10)], [{ a: "me", b: "star", answers: 9 }, { a: "me", b: "twin", answers: 8 }]);
    expect(buildAtlas({ ...base, graphs: [g] }).things.me.near.a.map((n) => n[1])).toEqual(["twin", "star"]);
  });
  it("keeps no more than ten names of a field that lead nowhere", () => {
    const many = graph("a", Array.from({ length: 40 }, (_, i) => node(`n${i}`, i + 1, 9)));
    expect(Object.keys(buildAtlas({ ...base, graphs: [many] }).things)).toHaveLength(10);
  });
});

describe("rank history", () => {
  it("leaves out weeks computed under another major version of the method", () => {
    const p = (week_start: string, methodology_version: string, rank: number | null) => ({ week_start, methodology_version, rank });
    const o = { entity: { id: "x", name: "x" }, trend: [{ category: { key: "a" }, points: [p("2026-12-20", "7.2", 3), p("2026-11-29", "4.3", 9), p("2026-12-06", "7.0", 5), p("2026-12-13", "7.1", null)] }] } as EntityOverviewResponse;
    expect(rankHistory(o)).toEqual([{ field: "a", points: [{ week: "2026-12-06", rank: 5 }, { week: "2026-12-20", rank: 3 }] }]);
  });
});
