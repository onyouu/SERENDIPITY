import { describe, expect, it } from "vitest";
import data from "../data/atlas.json";
import { Atlas } from "@/lib/atlas/atlas";
import type { AtlasData } from "@/lib/atlas/types";
import { oddTransfers, routeOfTheDay } from "@/lib/engine/highlights";
import { readPath } from "@/lib/engine/present";
import { matchSeed } from "@/lib/engine/seed";
import { EVERYWHERE, worthATry } from "@/lib/engine/worth";
import { wander } from "@/lib/engine/wander";

/** Holds for whichever week is committed: the weekly update runs these before it is merged. */
const atlas = new Atlas(data as unknown as AtlasData);
const open = atlas.fieldKeys().filter((k) => atlas.crossings(k).length > 0);

describe("the committed atlas", () => {
  it("is large enough to travel on", () => {
    expect(atlas.fieldKeys().length).toBeGreaterThan(150);
    expect(Object.keys(atlas.data.things).length).toBeGreaterThan(400);
  });
  it("only names fields it has, and every station is in two or more", () => {
    for (const t of Object.values(atlas.data.things)) {
      expect(Object.keys(t.in).length).toBeGreaterThan(1);
      for (const f of Object.keys(t.in)) expect(atlas.isField(f)).toBe(true);
    }
  });
  it("every route from every tenth field stands on measured crossings and never doubles back", () => {
    for (const seed of open.filter((_, i) => i % 10 === 0)) {
      for (const d of wander(atlas, { seed, changes: 3 }).discoveries) {
        expect(readPath(atlas, d.path)).not.toBeNull();
        expect(new Set(d.path).size).toBe(d.path.length);
        expect(d.steps.length).toBeLessThanOrEqual(3);
      }
    }
  });
  it("ends in something to enjoy, without going through shops that sell everything", () => {
    for (const word of ["등산", "커피", "여행", "소설", "보드게임", "캠핑"]) {
      const seed = matchSeed(atlas, word)[0].key;
      const { discoveries } = wander(atlas, { seed, changes: 3 });
      expect(discoveries.length, word).toBeGreaterThan(2);
      expect(worthATry(discoveries[0].target.key), `${word} → ${discoveries[0].target.label}`).toBe(true);
      for (const s of discoveries[0].steps) expect(s.via.fields, s.via.label).toBeLessThan(EVERYWHERE);
    }
  });
  it("reads a word inside a longer word as something else", () => {
    expect(matchSeed(atlas, "여행")[0].key).not.toBe("products-fashion-luggage");
    expect(matchSeed(atlas, "독서")[0].key).toMatch(/^content-books/);
  });
  it("more changes reach more fields", () => {
    const reach = (changes: 1 | 2) => wander(atlas, { seed: "places-travel-mountains", changes }).reachable;
    expect(reach(2)).toBeGreaterThan(reach(1));
  });
  it("has a route for every day of a month, and unexpected transfers for the first screen", () => {
    for (let d = 1; d <= 30; d++) expect(routeOfTheDay(atlas, `2027-01-${String(d).padStart(2, "0")}`)?.tryouts.length).toBe(3);
    expect(oddTransfers(atlas, 8).length).toBe(8);
  });
});
