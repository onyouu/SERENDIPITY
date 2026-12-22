import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { External, LineBadge } from "@/components/RouteDiagram";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";
import { josa } from "@/lib/engine/josa";
import { fieldNode } from "@/lib/engine/present";
import { thingUrl } from "@/lib/genrank/links";

type P = { params: Promise<{ key: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => getAtlas().fieldKeys().map((key) => ({ key }));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { key } = await params;
  const atlas = getAtlas();
  if (!atlas.isField(key)) return {};
  const name = atlas.fieldName(key);
  const top = atlas.top(key).slice(0, 3).map((t) => t[2]);
  const title = `${name} 노선: 다른 분야로 갈아타는 역`;
  const description = `AI 답변 순위에서 ${name} 1~3위는 ${top.join(", ")}. 여기서 다른 분야로 이어지는 환승역 ${atlas.crossings(key).length}곳을 봅니다. ${atlas.week} 주, 출처 GenRank.com.`;
  const image = `/og?line=${key}`;
  return { title, description, alternates: { canonical: `/line/${key}` }, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", images: [image] } };
}

export default async function LinePage({ params }: P) {
  const { key } = await params;
  const atlas = getAtlas();
  if (!atlas.isField(key)) notFound();
  const line = fieldNode(atlas, key);
  const crossings = atlas.crossings(key);
  // Stations in rank order: the ten best known, and every transfer after them.
  const stops = new Map(atlas.top(key).map(([id, slug, name, rank, answers]) => [id, { id, slug, name, rank, answers }]));
  for (const { id, thing } of crossings) stops.set(id, { id, slug: thing.slug, name: thing.name, rank: thing.in[key][0], answers: thing.in[key][1] });
  const list = [...stops.values()].sort((a, b) => a.rank - b.rank);
  return (
    <Shell>
      <p className="inline-block px-3 py-1 text-white" style={{ background: line.color }}>
        {atlas.fieldName(atlas.tax.topOf(key))}
      </p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{line.label}</h1>
      <p className="mt-3 text-ink-2">
        역 번호는 AI 답변 순위입니다. 굵은 역은 다른 분야 순위에도 올라 있어 갈아탈 수 있습니다. {atlas.week} 주, <External href={line.url}>GenRank 전체 순위</External>
      </p>
      {crossings.length > 0 ? (
        <Link href={`/route?f=${key}&n=3`} className="mt-5 inline-block bg-ink px-5 py-2.5 font-bold text-white hover:bg-ink-2">
          {line.label}에서 출발하기
        </Link>
      ) : (
        <p className="mt-5 border-2 border-ink bg-sign p-4">{josa(line.label, "은/는")} 이번 주에 다른 분야와 겹치는 대상이 없어 갈아탈 수 없습니다.</p>
      )}
      <ol className="mt-8" aria-label={`${line.label} 순위`}>
        {list.map((s) => {
          const others = Object.entries(atlas.thing(s.id)?.in ?? {}).filter(([f]) => f !== key).sort((a, b) => a[1][0] - b[1][0]);
          return (
            <li key={s.id} className="track pb-5" style={{ "--track": line.color } as CSSProperties}>
              {others.length > 0 && <span className="stop top-1" aria-hidden="true" />}
              <p>
                <span className="inline-block w-12 text-ink-2">{s.rank}위</span>
                {others.length > 0 ? (
                  <Link href={`/station/${encodeURIComponent(s.slug)}`} className="text-lg font-bold hover:underline">
                    {s.name}
                  </Link>
                ) : (
                  <External href={thingUrl(s.slug)}>{s.name}</External>
                )}
                <span className="ml-2 text-sm text-ink-3">답변 {s.answers}건</span>
              </p>
              {others.length > 0 && (
                <p className="mt-1 flex flex-wrap gap-1.5 pl-12">
                  {others.slice(0, 4).map(([f]) => (
                    <LineBadge key={f} line={fieldNode(atlas, f)} />
                  ))}
                  {others.length > 4 && <span className="text-sm text-ink-2">외 {others.length - 4}개</span>}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </Shell>
  );
}
