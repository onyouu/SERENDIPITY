import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";
import { lineColor } from "@/lib/engine/lines";

export const metadata: Metadata = {
  title: "분야 전체 보기",
  description: "AI 답변 순위가 있는 분야와, 다른 분야 순위에도 함께 있는 이름의 수입니다. 출처 GenRank.com.",
  alternates: { canonical: "/lines" },
};

export default function Lines() {
  const atlas = getAtlas();
  const areas = Map.groupBy(atlas.fieldKeys(), (k) => atlas.tax.topOf(k));
  return (
    <Shell wide>
      <h1 className="text-3xl font-bold sm:text-4xl">분야 전체 보기</h1>
      <p className="mt-2 text-ink-2">
        분야 {atlas.fieldKeys().length}개, 두 분야 이상에 함께 있는 이름 {Object.keys(atlas.data.things).length.toLocaleString("ko-KR")}개. 숫자는 그 분야에서 다른 분야로 이어지는 이름의 수입니다.
      </p>
      {[...areas].map(([area, keys]) => (
        <section key={area} className="mt-10" aria-labelledby={`area-${area}`}>
          <h2 id={`area-${area}`} className="border-l-8 pl-3 text-xl font-bold" style={{ borderColor: lineColor(area) }}>
            {atlas.fieldName(area)}
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-x-8 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {keys
              .sort((a, b) => atlas.crossings(b).length - atlas.crossings(a).length)
              .map((k) => (
                <li key={k} className="border-t border-line">
                  <Link href={`/line/${k}`} className="flex justify-between gap-3 py-2 hover:underline">
                    {atlas.fieldName(k)}
                    <span className="text-ink-2">{atlas.crossings(k).length}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Shell>
  );
}
