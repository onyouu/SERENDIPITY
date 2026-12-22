import { describe, expect, it } from "vitest";
import { Atlas } from "@/lib/atlas/atlas";
import { pieceOf, withPiece } from "@/lib/atlas/live";
import { matchSeed } from "@/lib/engine/seed";
import { viewAt } from "@/lib/map/views";
import { data } from "./fixture";

const base = { ...structuredClone(data), fields: { ...data.fields, e1: { ko: "피부과", parent: "c", level: 2 } } };
const node = (id: string, rank: number, name = id) => ({ id, slug: id, name, rank, answers: 9 });
const graph = { category: { key: "e1" }, window: { from_week: "2026-12-06", to_week: "2026-12-27" }, nodes: [{ ...node("a-only", 1, "한라산"), slug: "a-only" }, ...Array.from({ length: 30 }, (_, i) => node(`n${i}`, i + 2))], edges: [{ a: "a-only", b: "n0", answers: 4 }] };

describe("a line that was not read ahead", () => {
  const atlas = new Atlas(base);
  it("is on the map and can be searched for", () => {
    expect(atlas.isLine("e1")).toBe(true);
    expect(atlas.isField("e1")).toBe(false);
    expect(atlas.isLine("c")).toBe(false);
    expect(atlas.isLine("__proto__")).toBe(false);
    expect(matchSeed(atlas, "피부과")[0].key).toBe("e1");
  });
  it("without a reading says so instead of showing stations", () => {
    const v = viewAt(atlas, {}, ["line", "e1"], "2026-12-22")!;
    expect(v.stops).toEqual([]);
    expect(v.panel.elsewhere).toContain("/c/e1");
  });
  it("once read, keeps ten names plus those the map knows, and finds its transfers", () => {
    const piece = pieceOf(base, graph);
    expect(Object.keys(piece.things)).toHaveLength(10);
    expect(piece.week).toBe("2026-12-27");
    const more = new Atlas(withPiece(base, piece));
    const v = viewAt(more, {}, ["line", "e1"], "2026-12-22")!;
    expect(v.stops.find((s) => s.name === "한라산")!.transfer).toBe(true);
    expect(v.panel.finds![0].fields.map((f) => f.name)).toContain("등산로");
    // The stored map is not changed by what one visitor opened.
    expect(base.things["a-only"].in).toEqual({ a1: [2, 30] });
  });
  it("says when nothing was ranked", () => expect(pieceOf(base, { ...graph, nodes: [], edges: [] }).top).toBeUndefined());
});
