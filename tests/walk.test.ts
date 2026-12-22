import { describe, expect, it } from "vitest";
import { findBridge } from "@/lib/engine/bridge";
import { pathOf, readPath, stepSentence, stepsOf, tryouts } from "@/lib/engine/present";
import { matchSeed } from "@/lib/engine/seed";
import { bestRoute, footing, personalizedPageRank, routesFrom } from "@/lib/engine/walk";
import { wander } from "@/lib/engine/wander";
import { small } from "./fixture";

const atlas = small();

describe("routes", () => {
  it("prefers the well evidenced way round over a thin direct one", () => {
    const r = bestRoute(routesFrom(atlas, "a1", { max: 3, avoidHubs: 0 }), "c1")!;
    expect(r.hops.map((h) => h.via)).toEqual(["x", "y"]);
  });
  it("uses the direct crossing when only one change is allowed", () => {
    const r = bestRoute(routesFrom(atlas, "a1", { max: 1, avoidHubs: 0 }), "c1")!;
    expect(r.hops.map((h) => h.via)).toEqual(["hub"]);
  });
  it("can be made to start with, or to avoid, a thing", () => {
    expect(bestRoute(routesFrom(atlas, "a1", { max: 1, avoidHubs: 0, firstVia: new Set(["hub"]) }), "b1")!.hops[0].via).toBe("hub");
    expect(bestRoute(routesFrom(atlas, "a1", { max: 1, avoidHubs: 0, avoidVia: new Set(["x"]) }), "b1")!.hops[0].via).toBe("hub");
  });
  it("footing falls with rank and rises with answers", () => {
    expect(footing(1, 40)).toBeGreaterThan(footing(50, 40));
    expect(footing(1, 40)).toBeGreaterThan(footing(1, 2));
  });
  it("PageRank keeps more of the walker near the start", () => {
    const p = personalizedPageRank(atlas, "a1", 0);
    expect(p.get("b1")!).toBeGreaterThan(p.get("c1")!);
    expect([...p.values()].reduce((n, x) => n + x, 0)).toBeCloseTo(1, 6);
  });
});

describe("wander and bridge", () => {
  it("a station without another field gives no discoveries instead of an invented one", () => {
    expect(wander(atlas, { seed: "d1", changes: 3 }).discoveries).toEqual([]);
    expect(findBridge(atlas, "a1", "d1")).toEqual([]);
  });
  it("rejects fields that are not on the map", () => {
    expect(() => wander(atlas, { seed: "nope", changes: 1 })).toThrow("UNKNOWN_SEED");
    expect(() => wander(atlas, { seed: "a", changes: 1 })).toThrow("UNKNOWN_SEED");
  });
  it("offers routes that leave through different things", () => {
    const first = findBridge(atlas, "a1", "c1").map((p) => p.path[1]);
    expect(first.length).toBeGreaterThan(1);
    expect(new Set(first).size).toBe(first.length);
  });
  it("suggests what is named with the bridge first and never the bridge itself", () => {
    const t = tryouts(atlas, "c1", "y");
    expect(t.map((x) => x.name)).toEqual(["겨울", "가을"]);
    expect(t[0].why).toBe("여름과 같은 답변 7건에 함께 나옴");
  });
});

describe("shared paths", () => {
  const hops = [{ from: "a1", via: "x", to: "b1" }, { from: "b1", via: "y", to: "c1" }];
  it("survive a round trip", () => {
    expect(readPath(atlas, pathOf(hops))).toEqual(hops);
    expect(stepSentence(stepsOf(atlas, hops)[0])).toBe("올레길은 등산로 1위이면서 음악 2위입니다.");
  });
  it("are refused when a crossing was not measured, or the shape is wrong", () => {
    expect(readPath(atlas, ["category:a1", "entity:y", "category:c1"])).toBeNull();
    expect(readPath(atlas, ["category:a1", "entity:__proto__", "category:b1"])).toBeNull();
    expect(readPath(atlas, ["category:a1", "entity:x"])).toBeNull();
    expect(readPath(atlas, ["entity:x", "category:a1", "entity:x"])).toBeNull();
    expect(readPath(atlas, [""])).toBeNull();
  });
});

describe("seed", () => {
  it("starts with a named thing and says why", () => {
    const [c] = matchSeed(atlas, "올레길");
    expect(c).toMatchObject({ key: "a1", via: "x", reason: "올레길이 1위인 분야" });
  });
  it("knows a field by the well known things in it", () => {
    expect(matchSeed(atlas, "한라산 좋아해")[0].key).toBe("a1");
  });
  it("finds nothing rather than something random", () => {
    expect(matchSeed(atlas, "zzqx")).toEqual([]);
    expect(matchSeed(atlas, "")).toEqual([]);
  });
});
