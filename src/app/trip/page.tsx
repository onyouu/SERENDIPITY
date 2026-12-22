import type { Metadata } from "next";
import Link from "next/link";
import { Why } from "@/components/RouteDiagram";
import { Shell } from "@/components/Shell";
import { TripPlanner } from "@/components/TripPlanner";
import { getAtlas } from "@/lib/atlas";
import { actionFor } from "@/lib/engine/actions";
import { josa } from "@/lib/engine/josa";
import { readPath, stepSentence, stepsOf, tryouts } from "@/lib/engine/present";

type SP = Promise<Record<string, string | string[] | undefined>>;

function load(p: string | string[] | undefined) {
  const atlas = getAtlas();
  const ids = typeof p === "string" ? p.slice(0, 1200).split("~") : [];
  const hops = readPath(atlas, ids);
  if (!hops) return null;
  const to = hops[hops.length - 1];
  return { ids, steps: stepsOf(atlas, hops), picks: tryouts(atlas, to.to, to.via) };
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { p } = await searchParams;
  const trip = load(p);
  if (!trip) return { title: "지금은 이어지지 않는 길", robots: { index: false } };
  const from = trip.steps[0].from.label;
  const to = trip.steps[trip.steps.length - 1].to.label;
  const title = `${josa(from, "을/를")} 좋아한다면, ${to}`;
  const description = trip.steps.map(stepSentence).join(" ");
  const image = `/og?p=${encodeURIComponent(String(p))}`;
  return { title, description, robots: { index: false, follow: true }, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", images: [image] } };
}

export default async function TripPage({ searchParams }: { searchParams: SP }) {
  const atlas = getAtlas();
  const trip = load((await searchParams).p);
  if (!trip)
    return (
      <Shell>
        <h1 className="text-2xl font-bold">지금은 이어지지 않는 길입니다</h1>
        <p className="mt-3 text-ink-2">
          순위는 매주 새로 매겨집니다. {atlas.week} 주 순위에서는 이 이름이 두 분야에 함께 있지 않거나, 주소가 잘렸습니다.
        </p>
        <Link href="/" className="mt-5 inline-block bg-ink px-5 py-2.5 font-bold text-white">
          새로 찾기
        </Link>
      </Shell>
    );
  const { ids, steps, picks } = trip;
  const from = steps[0].from;
  const to = steps[steps.length - 1].to;
  const names = [from.label, ...steps.flatMap((s) => [s.via.label, s.to.label])];
  return (
    <Shell>
      <h1 className="leading-tight font-bold">
        <span className="block text-lg font-normal text-ink-2">{josa(from.label, "을/를")} 좋아한다면,</span>
        <span className="text-3xl sm:text-4xl">{to.label}에서 하나만 해 보기</span>
      </h1>
      <section className="mt-6" aria-labelledby="plan">
        <h2 id="plan" className="sr-only">
          하나 골라 날짜 정하기
        </h2>
        <TripPlanner
          path={ids}
          names={names}
          fields={[from.key, ...steps.map((s) => s.to.key)]}
          picks={picks.map((t) => {
            const a = actionFor(to.key, t.name);
            return { name: t.name, plan: a.plan, action: a.href };
          })}
        />
      </section>
      <section className="mt-10" aria-labelledby="why">
        <h2 id="why" className="text-xl font-bold">
          왜 이게 나왔나요?
        </h2>
        <p className="mt-1 mb-4 text-ink-2">두 분야의 순위에 함께 있는 이름을 징검다리 삼아 건너왔어요.</p>
        <Why steps={steps} week={atlas.week} trend />
      </section>
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
        <Link href={`/route?f=${to.key}&n=3`} className="underline">
          {josa(to.label, "을/를")} 좋아한다면?
        </Link>
        <Link href={`/route?f=${from.key}&n=3`} className="underline">
          {from.label}에서 다시 찾기
        </Link>
      </p>
      <p className="mt-6 text-sm text-ink-2">
        두 순위에 함께 올랐다는 뜻일 뿐, 두 분야가 비슷하거나 {josa(to.label, "이/가")} 더 낫다는 뜻은 아닙니다.
      </p>
    </Shell>
  );
}
