import { describe, expect, it } from "vitest";
import { findBridge } from "@/lib/engine/bridge";
import { expandNode } from "@/lib/engine/expand";
import { matchSeed } from "@/lib/engine/seed";
import { spark } from "@/lib/engine/spark";
import { verifyPath } from "@/lib/engine/verify";
import { WALK_TYPES } from "@/lib/engine/walk";
import { wander } from "@/lib/engine/wander";
import { sampleWorldStats } from "@/lib/genrank/mock";
import { sampleApi } from "./helpers";

describe("sample world", () => {
  it("is non-trivial", () => {
    const s = sampleWorldStats();
    expect(s.categories).toBeGreaterThan(40);
    expect(s.entities).toBeGreaterThan(150);
  });
});

describe("seed matching", () => {
  it("maps a free sentence to plausible fields with reasons", async () => {
    const api = sampleApi();
    const r = await matchSeed(api, "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어");
    expect(r.candidates.length).toBeGreaterThan(0);
    expect(["concepts-learning", "services-study-cafe"]).toContain(r.candidates[0].key);
    expect(r.candidates[0].reasons.length).toBeGreaterThan(0);
  });
  it("prefers a field that covers several words of the sentence", async () => {
    const r = await matchSeed(sampleApi(), "음악과 인공지능을 결합하고 싶어");
    expect(r.candidates[0].key).toBe("software-ai-music");
  });
  it("seeds from an entity name", async () => {
    const r = await matchSeed(sampleApi(), "노션");
    expect(r.candidates.map((c) => c.key)).toContain("software-productivity");
  });
  it("returns no candidates for gibberish instead of failing", async () => {
    const r = await matchSeed(sampleApi(), "zzqx qqqv");
    expect(r.candidates).toEqual([]);
  });
});

describe("wander", () => {
  it("returns only paths made of observed relations", async () => {
    const api = sampleApi();
    const r = await wander(api, { seeds: ["concepts-learning"], wander: 0.5 });
    expect(r.discoveries.length).toBeGreaterThan(2);
    for (const d of r.discoveries) {
      expect(d.path[0].node.id).toBe("category:concepts-learning");
      expect(d.path[d.path.length - 1].node.kind).toBe("category");
      for (const s of d.path.slice(1)) {
        expect(WALK_TYPES).toContain(s.edge!.type);
        expect(s.edge!.evidence.observed).toBe(true);
      }
      expect(d.score.total).toBeGreaterThan(0);
    }
  });

  it("the exploration dial really changes the result", async () => {
    const api = sampleApi();
    const seeds = ["services-study-cafe", "concepts-learning", "software-music-streaming", "services-travel", "concepts-evolution"];
    let changed = 0;
    for (const s of seeds) {
      const a = await wander(api, { seeds: [s], wander: 0 });
      const b = await wander(api, { seeds: [s], wander: 1 });
      const ka = a.discoveries.map((d) => d.target.key).join();
      const kb = b.discoveries.map((d) => d.target.key).join();
      if (ka !== kb) changed++;
    }
    expect(changed).toBeGreaterThanOrEqual(3);
  });

  it("rejects unknown seeds", async () => {
    await expect(wander(sampleApi(), { seeds: ["nope"], wander: 0.5 })).rejects.toThrow("UNKNOWN_SEED");
  });

  it("annotates nodes for drawing", async () => {
    const r = await wander(sampleApi(), { seeds: ["concepts-learning"], wander: 1 });
    const cats = r.fragment.nodes.filter((n) => n.kind === "category");
    expect(cats.every((c) => typeof c.novelty === "number" && c.top)).toBe(true);
    expect(r.tops.length).toBeGreaterThanOrEqual(10);
  });
});

describe("bridge", () => {
  it("connects two distant fields through observed relations", async () => {
    const r = await findBridge(sampleApi(), "concepts-learning", "concepts-evolution");
    expect(r.paths.length).toBeGreaterThan(0);
    const p = r.paths[0].steps;
    expect(p[0].node.key).toBe("concepts-learning");
    expect(p[p.length - 1].node.key).toBe("concepts-evolution");
    expect(p.slice(1).every((s) => s.edge?.evidence.observed)).toBe(true);
  });
  it("returns distinct first pivots", async () => {
    const r = await findBridge(sampleApi(), "services-study-cafe", "software-ai-music");
    const firsts = r.paths.map((p) => p.steps[1].node.id);
    expect(new Set(firsts).size).toBe(firsts.length);
  });
});

describe("verify + spark", () => {
  it("re-verifies a discovered path and writes a card that separates facts from interpretation", async () => {
    const api = sampleApi();
    const r = await wander(api, { seeds: ["concepts-learning"], wander: 1 });
    const ids = r.discoveries[0].path.map((s) => s.node.id);
    const v = await verifyPath(api, ids);
    expect(v.steps.map((s) => s.node.id)).toEqual(ids);
    const card = await spark(api, { path: v.steps, treeDistance: v.treeDistance, seedText: "혼자 공부" });
    expect(card.observed.source).toBe("GenRank.com");
    expect(card.observed.evidence.length).toBe(ids.length - 1);
    expect(card.interpretation.nextQuestions).toHaveLength(3);
    expect(card.sample).toBe(true);
    expect(card.title.length).toBeGreaterThan(3);
  });

  it("refuses a fabricated relation", async () => {
    const api = sampleApi();
    const g = await api.categoryGraph("concepts-learning");
    const other = await api.categoryGraph("orgs-communities");
    const fake = ["category:concepts-learning", `entity:${g.nodes[0].id}`, `entity:${other.nodes[0].id}`, "category:orgs-communities"];
    await expect(verifyPath(api, fake)).rejects.toThrow("PATH_UNOBSERVED");
  });

  it("refuses malformed paths", async () => {
    await expect(verifyPath(sampleApi(), ["entity:x", "category:a", "category:b"])).rejects.toThrow();
    await expect(verifyPath(sampleApi(), ["category:a", "category:b", "category:c"])).rejects.toThrow("PATH_UNOBSERVED");
  });
});

describe("expand", () => {
  it("opens an entity into the fields it is ranked in and its co-mentions", async () => {
    const api = sampleApi();
    const s = await api.searchEntities("노션");
    const f = await expandNode(api, `entity:${s.entities[0].id}`, ["concepts-learning"]);
    expect(f.nodes.some((n) => n.kind === "category" && n.key === "software-collab")).toBe(true);
    expect(f.edges.length).toBeGreaterThan(0);
  });
});
