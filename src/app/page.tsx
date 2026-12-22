import Link from "next/link";
import { LineBadge, Picks, Why } from "@/components/RouteDiagram";
import { RouteForm } from "@/components/RouteForm";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";
import { josa } from "@/lib/engine/josa";
import { fieldNode, thingNode } from "@/lib/engine/present";
import { newTransfers, oddTransfers, routeOfTheDay, today } from "@/lib/engine/highlights";

// The example of the day changes at midnight in Korea.
export const revalidate = 1800;

const EXAMPLES = ["등산", "커피", "여행", "소설", "보드게임", "K-Pop"];

export default function Home() {
  const atlas = getAtlas();
  const daily = routeOfTheDay(atlas, today());
  const fresh = newTransfers(atlas, 6);
  const odd = oddTransfers(atlas, 8);
  return (
    <Shell wide>
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-14">
        <section>
          <h1 className="text-[2rem] leading-tight font-bold tracking-tight sm:text-5xl">
            좋아하는 걸 적으면,
            <br />
            안 해 본 걸 찾아 줘요.
          </h1>
          <p className="mt-4 text-[17px] text-ink-2">
            쉬는 날 또 보던 것만 고르게 되나요? 비슷한 것 말고, 전혀 다른 분야에서 해 볼 만한 것 세 가지를 찾아 드려요. 왜 나왔는지도 순위로 보여 드려요.
          </p>
          <div className="mt-6">
            <RouteForm />
          </div>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="눌러서 해 보기">
            {EXAMPLES.map((e) => (
              <li key={e}>
                <Link href={`/route?from=${encodeURIComponent(e)}&n=3`} className="inline-block border border-line bg-sign px-3 py-1.5 hover:border-ink">
                  {e}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {daily && (
          <section aria-labelledby="daily">
            <p className="text-ink-2">오늘의 예</p>
            <h2 id="daily" className="mb-4 text-2xl leading-snug font-bold">
              {josa(daily.word, "을/를")} 좋아한다면, {josa(daily.steps[daily.steps.length - 1].to.label, "은/는")} 어때요?
            </h2>
            <Picks tryouts={daily.tryouts} />
            <h3 className="mt-6 mb-3 font-bold">왜 이게 나왔나요?</h3>
            <Why steps={daily.steps} week={atlas.week} />
          </section>
        )}
      </div>

      {fresh.length > 0 && (
        <section className="mt-16" aria-labelledby="fresh">
          <h2 id="fresh" className="text-xl font-bold">
            이번 주 새로 겹친 이름
          </h2>
          <p className="mt-1 text-ink-2">지난주에는 없던 분야의 순위에 이번 주 처음 보인 것들입니다.</p>
          <ul className="mt-4 grid gap-x-10 sm:grid-cols-2">
            {fresh.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line py-3">
                <Link href={thingNode(atlas, x.id).href} className="text-lg font-bold hover:underline">
                  {x.thing.name}
                </Link>
                <LineBadge line={fieldNode(atlas, x.field)} /> {x.rank}위
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16" aria-labelledby="odd">
        <h2 id="odd" className="text-xl font-bold">
          이게 왜 여기에도 있지?
        </h2>
        <p className="mt-1 text-ink-2">전혀 다른 두 분야의 순위에 함께 있는 이름들입니다. Serendipity는 이런 이름을 징검다리 삼아 다른 분야를 찾아갑니다.</p>
        <ul className="mt-4 grid gap-x-10 sm:grid-cols-2">
          {odd.map((s) => (
            <li key={s.via.id} className="border-t border-line py-3">
              <Link href={s.via.href} className="text-lg font-bold hover:underline">
                {s.via.label}
              </Link>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
                <LineBadge line={s.from} /> {s.fromRank}위
                <LineBadge line={s.to} /> {s.toRank}위
              </p>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
