import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { External, LineBadge } from "@/components/RouteDiagram";
import { RankTrend } from "@/components/RankTrend";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";
import { fieldNode } from "@/lib/engine/present";
import { thingUrl } from "@/lib/genrank/links";

type P = { params: Promise<{ slug: string }> };
// Built on first visit, then served as a static page until the next weekly atlas is deployed.
export const generateStaticParams = () => [];

function find(raw: string) {
  try {
    return getAtlas().thingBySlug(decodeURIComponent(raw));
  } catch {
    return undefined;
  }
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const atlas = getAtlas();
  const hit = find(slug);
  if (!hit) return {};
  const places = Object.entries(hit.thing.in).sort((a, b) => a[1][0] - b[1][0]);
  const title = `${hit.thing.name}: ${places.length}개 분야에 있는 환승역`;
  const description = `${hit.thing.name}의 AI 답변 순위: ${places.slice(0, 4).map(([f, [r]]) => `${atlas.fieldName(f)} ${r}위`).join(", ")}. ${atlas.week} 주, 출처 GenRank.com.`;
  const image = `/og?station=${encodeURIComponent(hit.id)}`;
  return { title, description, alternates: { canonical: `/station/${encodeURIComponent(hit.thing.slug)}` }, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", images: [image] } };
}

export default async function StationPage({ params }: P) {
  const { slug } = await params;
  const atlas = getAtlas();
  const hit = find(slug);
  if (!hit) notFound();
  const { id, thing } = hit;
  const places = Object.entries(thing.in).sort((a, b) => a[1][0] - b[1][0]);
  return (
    <Shell>
      <h1 className="text-3xl font-bold sm:text-4xl">{thing.name}</h1>
      <p className="mt-2 text-ink-2">
        {places.length}개 분야의 순위에 함께 있는 환승역입니다. {atlas.week} 주, <External href={thingUrl(thing.slug)}>GenRank에서 보기</External>
      </p>
      <ul className="mt-6">
        {places.map(([f, [rank, answers]]) => {
          const line = fieldNode(atlas, f);
          return (
            <li key={f} className="border-t border-line py-4">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <LineBadge line={line} />
                <b className="text-xl">{rank}위</b>
                <span className="text-ink-2">AI 답변 {answers}건</span>
              </p>
              {thing.near[f]?.length > 0 && (
                <p className="mt-1.5 text-[15px] text-ink-2">
                  같은 답변에 함께 나온 것:{" "}
                  {thing.near[f].map(([s, n, c], i) => (
                    <span key={s}>
                      {i > 0 && ", "}
                      <External href={thingUrl(s)}>{n}</External> {c}건
                    </span>
                  ))}
                </p>
              )}
              <p className="mt-1 text-[15px]">
                <Link href={`/route?from=${encodeURIComponent(thing.name)}&f=${f}&n=3`} className="underline">
                  {line.label}에서 {thing.name} 타고 떠나기
                </Link>
              </p>
            </li>
          );
        })}
      </ul>
      <section className="mt-6 border-t border-line pt-4" aria-labelledby="trend">
        <h2 id="trend" className="font-bold">
          최근 순위
        </h2>
        <RankTrend thing={id} fields={places.slice(0, 5).map(([key]) => ({ key, label: atlas.fieldName(key) }))} />
      </section>
    </Shell>
  );
}
