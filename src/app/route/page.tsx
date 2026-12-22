import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Picks, RouteStrip, tripHref, Why } from "@/components/RouteDiagram";
import { RouteForm } from "@/components/RouteForm";
import { Shell } from "@/components/Shell";
import { getAtlas } from "@/lib/atlas";
import { findBridge, type BridgePath } from "@/lib/engine/bridge";
import { josa } from "@/lib/engine/josa";
import { searchLive } from "@/lib/engine/live";
import { matchSeed } from "@/lib/engine/seed";
import type { SeedCandidate } from "@/lib/engine/types";
import { wander, type Changes } from "@/lib/engine/wander";
import { getApi } from "@/lib/genrank";
import { addressOf, allowed } from "@/lib/server/http";

type SP = Promise<Record<string, string | string[] | undefined>>;
type Q = ReturnType<typeof read>;

const one = (v: string | string[] | undefined, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function read(sp: Awaited<SP>) {
  const n = Number(one(sp.n, 1));
  return {
    from: one(sp.from, 100),
    to: one(sp.to, 100),
    f: one(sp.f, 100),
    t: one(sp.t, 100),
    n: ([1, 2, 3].includes(n) ? n : 3) as Changes,
    skip: one(sp.skip, 2000).split(",").filter(Boolean).slice(0, 40),
  };
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const q = read(await searchParams);
  const from = q.from || (q.f && getAtlas().fieldName(q.f)) || "좋아하는 것";
  // Searches are endless; the line and station pages are the ones to index.
  return { title: q.to ? `${josa(from, "과/와")} ${q.to} 잇기` : `${josa(from, "을/를")} 좋아한다면`, robots: { index: false, follow: true } };
}

const link = (q: Q, change: Partial<Record<keyof Q, string>>) => {
  const p = new URLSearchParams();
  const all = { from: q.from, to: q.to, f: q.f, t: q.t, n: String(q.n), ...change };
  for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
  return `/route?${p}`;
};

/** The atlas first; GenRank's own search only for names it does not hold. */
async function candidates(text: string): Promise<{ list: SeedCandidate[]; failed: boolean }> {
  const list = text ? matchSeed(getAtlas(), text) : [];
  if (list.length || !text) return { list, failed: false };
  const api = getApi();
  if (!api) return { list, failed: false };
  if (!allowed(addressOf(await headers()))) return { list, failed: true };
  try {
    return { list: await searchLive(getAtlas(), api, text), failed: false };
  } catch {
    return { list, failed: true };
  }
}

export default async function RoutePage({ searchParams }: { searchParams: SP }) {
  const q = read(await searchParams);
  const atlas = getAtlas();
  const [a, b] = await Promise.all([candidates(q.from), candidates(q.to)]);
  const pick = (key: string, list: SeedCandidate[]) => (atlas.isField(key) ? { key, via: list.find((c) => c.key === key)?.via } : list[0]);
  const start = pick(q.f, a.list);
  const end = pick(q.t, b.list.filter((c) => c.key !== start?.key));

  let paths: BridgePath[] = [];
  const toField = !!start && !!end;
  if (start && end) paths = findBridge(atlas, start.key, end.key);
  else if (start && !q.to) paths = wander(atlas, { seed: start.key, via: start.via, changes: q.n, seen: q.skip }).discoveries;
  // A named thing may lead nowhere else; the field it is in still can.
  if (start?.via && !paths.length && !q.to) paths = wander(atlas, { seed: start.key, changes: q.n, seen: q.skip }).discoveries;

  const shown = paths.map((p) => p.steps[p.steps.length - 1].to.key);
  const [first, ...rest] = paths;
  const found = first?.steps[first.steps.length - 1].to;
  return (
    <Shell>
      <RouteForm from={q.from || (start ? atlas.fieldName(start.key) : "")} to={q.to} changes={q.n} compact />

      {first ? (
        <>
          <section className="mt-8" aria-labelledby="first">
            {toField ? (
              <h1 id="first" className="text-3xl leading-tight font-bold sm:text-4xl">
                {josa(first.steps[0].from.label, "과/와")} {josa(found!.label, "은/는")} 이렇게 이어져요
              </h1>
            ) : (
              <h1 id="first" className="leading-tight font-bold">
                <span className="block text-lg font-normal text-ink-2">{josa(q.from || first.steps[0].from.label, "을/를")} 좋아한다면,</span>
                <span className="text-3xl sm:text-4xl">{josa(found!.label, "은/는")} 어때요?</span>
              </h1>
            )}
            {toField ? (
              <div className="mt-6">
                <Why steps={first.steps} week={atlas.week} />
                <h2 className="mt-8 mb-3 text-xl font-bold">{found!.label}에서 해 볼 것</h2>
                <Picks tryouts={first.tryouts} />
              </div>
            ) : (
              <div className="mt-5">
                <Picks tryouts={first.tryouts} />
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={tripHref(first.path)} className="bg-ink px-5 py-2.5 font-bold text-white hover:bg-ink-2">
                하나 골라 날짜 정하기
              </Link>
              {!toField && (
                <Link href={link(q, { skip: [...new Set([...q.skip, ...shown])].slice(-40).join(",") })} className="border-2 border-ink bg-sign px-5 py-2 font-bold hover:bg-ink hover:text-white">
                  다른 걸로 바꾸기
                </Link>
              )}
            </div>
            {!toField && (
              <>
                <h2 className="mt-10 text-xl font-bold">왜 이게 나왔나요?</h2>
                <p className="mt-1 mb-4 text-ink-2">두 분야의 순위에 함께 있는 이름을 징검다리 삼아 건너왔어요.</p>
                <Why steps={first.steps} week={atlas.week} />
              </>
            )}
          </section>
          {a.list.length > 1 && <Choices title={`“${q.from}”에 맞는 다른 분야에서 다시 찾기`} list={a.list} current={start?.key} href={(key) => link(q, { f: key })} />}
          {b.list.length > 1 && <Choices title={`“${q.to}”에 맞는 다른 분야로 바꾸기`} list={b.list.filter((c) => c.key !== start?.key)} current={end?.key} href={(key) => link(q, { t: key })} />}
          {rest.length > 0 && (
            <section className="mt-12" aria-labelledby="rest">
              <h2 id="rest" className="text-xl font-bold">
                {toField ? "다르게 이어지는 길" : "이런 것도 있어요"}
              </h2>
              <ul className="mt-3">
                {rest.map((p) => (
                  <li key={p.path.join()} className="border-t border-line">
                    <Link href={tripHref(p.path)} className="block py-4 hover:bg-sign">
                      <b className="mb-1.5 block text-lg">{p.tryouts.map((t) => t.name).join(", ")}</b>
                      <RouteStrip steps={p.steps} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <Nothing q={q} start={start?.key} end={end?.key} failed={a.failed || b.failed} />
      )}
    </Shell>
  );
}

function Choices({ title, list, current, href }: { title: string; list: SeedCandidate[]; current?: string; href: (key: string) => string }) {
  return (
    <nav aria-label={title} className="mt-8 flex flex-wrap items-center gap-2 text-[15px]">
      <span className="w-full text-sm text-ink-2">{title}</span>
      {list.slice(0, 6).map((c) => (
        <Link key={c.key} href={href(c.key)} aria-current={c.key === current ? "true" : undefined} className={`border px-2.5 py-1 ${c.key === current ? "border-ink bg-ink text-white" : "border-line bg-sign hover:border-ink"}`}>
          {c.label}
        </Link>
      ))}
    </nav>
  );
}

/** Says which part failed and offers the nearest thing that works. */
function Nothing({ q, start, end, failed }: { q: Q; start?: string; end?: string; failed: boolean }) {
  const atlas = getAtlas();
  const missing = !start ? q.from : q.to && !end ? q.to : "";
  const parent = start && atlas.data.fields[start].parent;
  const siblings = atlas
    .fieldKeys()
    .filter((k) => k !== start && atlas.crossings(k).length > 0 && (parent ? atlas.data.fields[k].parent === parent : ["content-webtoons", "places-travel-mountains", "products-food-coffee", "content-music-kpop"].includes(k)))
    .slice(0, 6);
  return (
    <section role="alert" className="mt-8 border-2 border-ink bg-sign p-5">
      <h2 className="text-xl font-bold">
        {!q.from && !start ? "좋아하는 것을 적어 주세요" : failed ? "이름을 찾아보지 못했습니다" : missing ? `“${missing}”에 맞는 분야를 찾지 못했습니다` : "이어지는 분야가 없습니다"}
      </h2>
      <p className="mt-2 text-ink-2">
        {failed
          ? "GenRank.com 검색이 지금 응답하지 않습니다. 잠시 뒤 다시 찾거나, 아래에서 골라 보세요."
          : missing || !start
            ? "이번 주 순위에 있는 분야나 이름만 찾을 수 있습니다. 더 짧은 낱말로 적거나, 아래에서 골라 보세요."
            : `${josa(atlas.fieldName(start), "은/는")} 이번 주에 다른 분야 순위와 겹치는 대상이 ${end ? "그 분야까지 이어지지 않습니다" : "없습니다"}. 가까운 분야로 찾아보세요.`}
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {siblings.map((k) => (
          <li key={k}>
            <Link href={`/route?f=${k}&n=${q.n}`} className="inline-block border border-line px-3 py-1.5 hover:border-ink">
              {atlas.fieldName(k)}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/lines" className="inline-block px-3 py-1.5 underline">
            분야 전체 보기
          </Link>
        </li>
      </ul>
    </section>
  );
}
