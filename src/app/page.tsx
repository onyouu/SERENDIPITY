import Link from "next/link";
import { LineBadge, RouteDiagram, tripHref } from "@/components/RouteDiagram";
import { RouteForm } from "@/components/RouteForm";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";
import { fieldNode, thingNode } from "@/lib/engine/present";
import { newTransfers, oddTransfers, routeOfTheDay, today } from "@/lib/engine/highlights";

// The route of the day changes at midnight in Korea.
export const revalidate = 1800;

const EXAMPLES = ["등산", "K-Pop", "웹툰", "다이소", "보드게임", "커피"];

export default function Home() {
  const atlas = getAtlas();
  const daily = routeOfTheDay(atlas, today());
  const fresh = newTransfers(atlas, 6);
  const odd = oddTransfers(atlas, 8);
  return (
    <Shell wide>
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section>
          <h1 className="text-[2rem] leading-tight font-bold tracking-tight sm:text-5xl">
            좋아하는 것에서 타고,
            <br />
            낯선 곳에서 내리세요.
          </h1>
          <p className="mt-4 text-[17px] text-ink-2">
            쉬는 날인데 또 보던 것만 고르게 될 때, 좋아하는 것 하나를 적어 보세요. 여러 분야의 AI 답변 순위에 함께 오른 것들을 갈아타며, 안 가 본 분야에서 오늘 해 볼 하나를 찾아 드립니다.
          </p>
          <div className="mt-6">
            <RouteForm />
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1" aria-label="출발 예시">
            {EXAMPLES.map((e) => (
              <li key={e}>
                <Link href={`/route?from=${encodeURIComponent(e)}&n=3`} className="inline-block py-1.5 underline underline-offset-4 hover:no-underline">
                  {e}에서 출발
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {daily && (
          <section aria-labelledby="daily">
            <h2 id="daily" className="mb-4 text-xl font-bold">
              오늘의 노선
            </h2>
            <RouteDiagram steps={daily.steps} tryouts={daily.tryouts} week={atlas.week} />
            <Link href={tripHref(daily.path)} className="mt-4 inline-block bg-ink px-5 py-2.5 font-bold text-white hover:bg-ink-2">
              이 노선으로 약속 잡기
            </Link>
          </section>
        )}
      </div>

      {fresh.length > 0 && (
        <section className="mt-16" aria-labelledby="fresh">
          <h2 id="fresh" className="text-xl font-bold">
            이번 주 새로 열린 환승역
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
          이번 주 뜻밖의 환승역
        </h2>
        <p className="mt-1 text-ink-2">서로 먼 두 분야의 순위에 함께 오른 것들입니다. 이름을 누르면 어디로 갈아탈 수 있는지 보입니다.</p>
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
