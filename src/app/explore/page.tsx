import type { Metadata } from "next";
import { Explorer } from "@/components/Explorer";

export const metadata: Metadata = { title: "탐색" };

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  const s = typeof sp.s === "string" && /^[a-z0-9][a-z0-9-]{0,99}$/.test(sp.s.split(",")[0]) ? sp.s.split(",")[0] : undefined;
  const wNum = typeof sp.w === "string" ? Number(sp.w) : NaN;
  const w = [0, 0.5, 1].includes(wNum) ? wNum : undefined;
  return <Explorer key={`${q}|${s ?? ""}`} initialQuery={q || "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어"} initialSeed={s} initialW={w} />;
}
