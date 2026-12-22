import { Atlas } from "@/lib/atlas/atlas";
import type { AtlasData } from "@/lib/atlas/types";

/**
 * a1 ─x─ b1 ─y─ c1      hub is ranked in every field, d1 has no way out
 */
export const data: AtlasData = {
  week: "2026-12-20",
  window: { from: "2026-11-29", to: "2026-12-20" },
  models: ["M1"],
  fields: {
    a: { ko: "가", parent: null, level: 1 },
    b: { ko: "나", parent: null, level: 1 },
    c: { ko: "다", parent: null, level: 1 },
    a1: { ko: "등산로", parent: "a", level: 2, top: ["x", "a-only"] },
    a2: { ko: "국립공원", parent: "a", level: 2, top: ["hub"] },
    b1: { ko: "음악", parent: "b", level: 2, top: ["b-only"] },
    c1: { ko: "웹툰", parent: "c", level: 2, top: ["y", "c-only", "c-2"] },
    d1: { ko: "외딴섬", parent: "a", level: 2, top: ["d-only"] },
  },
  things: {
    x: { name: "올레길", slug: "x-slug", in: { a1: [1, 40], b1: [2, 30] }, near: { a1: [["a-only", "한라산", 9]], b1: [["b-only", "봄노래", 12]] } },
    y: { name: "여름", slug: "y-slug", in: { b1: [3, 30], c1: [1, 30] }, near: { b1: [["b-only", "봄노래", 3]], c1: [["c-2", "겨울", 7]] } },
    hub: { name: "포털", slug: "hub", in: { a1: [9, 40], a2: [1, 9], b1: [9, 40], c1: [90, 2] }, near: { a1: [], a2: [], b1: [], c1: [] } },
    "a-only": { name: "한라산", slug: "a-only", in: { a1: [2, 30] }, near: { a1: [["x-slug", "올레길", 9]] } },
    "b-only": { name: "봄노래", slug: "b-only", in: { b1: [1, 50] }, near: { b1: [["x-slug", "올레길", 12]] } },
    "c-only": { name: "가을", slug: "c-only", in: { c1: [2, 20] }, near: { c1: [["y-slug", "여름", 4]] } },
    "c-2": { name: "겨울", slug: "c-2", in: { c1: [3, 10] }, near: { c1: [["y-slug", "여름", 7]] } },
    "d-only": { name: "등대", slug: "d-only", in: { d1: [1, 10] }, near: { d1: [] } },
  },
};
export const small = () => new Atlas(structuredClone(data));
