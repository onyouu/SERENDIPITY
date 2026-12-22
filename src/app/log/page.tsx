import type { Metadata } from "next";
import { Shell } from "@/components/Shell";
import { TripLog } from "@/components/TripLog";
import { getAtlas } from "@/lib/atlas";

export const metadata: Metadata = { title: "내 기록", description: "정해 둔 것과 해 본 것, 만나 본 분야를 모아 봅니다.", robots: { index: false, follow: true } };

export default function Log() {
  return (
    <Shell>
      <h1 className="text-3xl font-bold sm:text-4xl">내 기록</h1>
      <p className="mt-2 text-ink-2">해 본 것에 표시하면 만나 본 분야가 늘어납니다. 기록은 이 브라우저에만 있습니다.</p>
      <TripLog total={getAtlas().fieldKeys().length} />
    </Shell>
  );
}
