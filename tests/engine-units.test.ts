import { describe, expect, it } from "vitest";
import { josa } from "@/lib/engine/josa";
import { diversity, hubFactor, serendipityScore } from "@/lib/engine/score";
import { Taxonomy } from "@/lib/engine/taxonomy";
import { keywords, similarity, tokenize } from "@/lib/engine/text";

const tax = new Taxonomy({
  categories: [
    { key: "a", name_ko: "A", level: 1 },
    { key: "a1", name_ko: "A1", level: 2, parent_key: "a" },
    { key: "a2", name_ko: "A2", level: 2, parent_key: "a" },
    { key: "b", name_ko: "B", level: 1 },
    { key: "b1", name_ko: "B1", level: 2, parent_key: "b" },
  ],
});

describe("taxonomy", () => {
  it("measures distance through the lowest common ancestor", () => {
    expect(tax.distance("a1", "a1")).toBe(0);
    expect(tax.distance("a1", "a2")).toBe(2);
    expect(tax.distance("a1", "b1")).toBe(4);
    expect(tax.novelty("a1", "a2")).toBe(0.5);
    expect(tax.novelty("a1", "b1")).toBe(1);
    expect(tax.topOf("b1")).toBe("b");
    expect(tax.isAncestor("a", "a1")).toBe(true);
  });
});

describe("serendipity score", () => {
  const base = { relevance: 0.8, novelty: 0.2, bridge: 0.5, evidence: 0.9, hub: 0.6 };
  it("reduces to relevance × evidence when wander = 0", () => {
    const s = serendipityScore(base, 0);
    expect(s.total).toBeCloseTo(0.8 * 0.9, 6);
    expect(serendipityScore({ ...base, novelty: 1 }, 0).total).toBeCloseTo(s.total, 6);
  });
  it("rewards novelty more as wander grows", () => {
    const near = { ...base, novelty: 0.2 };
    const far = { ...base, novelty: 1, relevance: 0.4 };
    expect(serendipityScore(near, 0).total).toBeGreaterThan(serendipityScore(far, 0).total);
    expect(serendipityScore(far, 1).total).toBeGreaterThan(serendipityScore(near, 1).total);
  });
  it("keeps every factor in (0,1] and the total bounded", () => {
    const s = serendipityScore({ relevance: 2, novelty: -1, bridge: 0, evidence: 5, hub: 9 }, 0.5);
    for (const v of Object.values(s)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it("diversity and hub helpers behave", () => {
    expect(diversity(["x", "x"])).toBe(0);
    expect(diversity(["x", "y"])).toBeCloseTo(0.5);
    expect(hubFactor(1, 1)).toBe(1);
    expect(hubFactor(40, 1)).toBeLessThan(0.5);
  });
});

describe("text", () => {
  it("strips particles and stop words", () => {
    expect(tokenize("혼자 공부하는 학생들을 위한 서비스를 만들고 싶어")).toEqual(["혼자", "공부", "학생"]);
  });
  it("keeps words that only look like they end in a particle", () => {
    expect(tokenize("고양이")).toEqual(["고양이"]);
    expect(tokenize("책 읽기")).toEqual(["책"]);
  });
  it("expands with the lexicon at lower weight", () => {
    const k = keywords("음악과 인공지능");
    expect(k.find((x) => x.term === "음악")?.weight).toBe(1);
    expect(k.find((x) => x.term === "ai")?.weight).toBe(0.6);
  });
  it("matches inflected Korean by bigrams", () => {
    expect(similarity("공부하는", "공부법")).toBeGreaterThan(0.3);
    expect(similarity("여행", "진화")).toBe(0);
  });
});

describe("josa", () => {
  it("chooses particles by final consonant", () => {
    expect(josa("노션", "을/를")).toBe("노션을");
    expect(josa("듀오링고", "을/를")).toBe("듀오링고를");
    expect(josa("파인만 학습법", "과/와")).toBe("파인만 학습법과");
    expect(josa("엔델", "으로/로")).toBe("엔델로");
    expect(josa("공부법", "으로/로")).toBe("공부법으로");
  });
});
