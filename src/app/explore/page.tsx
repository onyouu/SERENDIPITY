import type { Metadata } from "next";
import { Explorer } from "@/components/Explorer";
import { getApi } from "@/lib/genrank";
import { matchSeed } from "@/lib/engine/seed";

export const metadata: Metadata = { title: "탐색" };

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  const s = typeof sp.s === "string" && /^[a-z0-9][a-z0-9-]{0,99}$/.test(sp.s.split(",")[0]) ? sp.s.split(",")[0] : undefined;
  const wNum = typeof sp.w === "string" ? Number(sp.w) : NaN;
  const w = [0, 0.5, 1].includes(wNum) ? wNum : undefined;
  const query = q.trim().length >= 2 ? q.trim() : "혼자 공부하는 학생들을 위한 서비스를 만들고 싶어";
  // Match the seed on the server (cached, 1–4 API calls) so the first paint already shows it.
  // If it fails, the client does it again and shows the error there.
  let seedResult: { candidates: Awaited<ReturnType<typeof matchSeed>>["candidates"]; mode: "live" | "sample" } | undefined;
  try {
    const api = getApi();
    const r = await matchSeed(api, query);
    seedResult = { candidates: r.candidates, mode: api.mode() };
  } catch {
    seedResult = undefined;
  }
  return <Explorer key={`${query}|${s ?? ""}`} initialQuery={query} initialSeed={s} initialW={w} initialSeedResult={seedResult} />;
}
