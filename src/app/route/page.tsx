import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { RouteDiagram, RouteStrip, tripHref } from "@/components/RouteDiagram";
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
  return { title: `${from}에서 ${q.to ? `${josa(q.to, "으로/로")} 가는` : "떠나는"} 노선`, robots: { index: false, follow: true } };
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
  return (
    <Shell>
      <h1 className="sr-only">노선 찾기 결과</h1>
      <RouteForm from={q.from || (start ? atlas.fieldName(start.key) : "")} to={q.to} changes={q.n} />

      {a.list.length > 1 && <Choices title="출발 분야" list={a.list} current={start?.key} href={(key) => link(q, { f: key })} />}
      {start && a.list.find((c) => c.key === start.key) && <p className="mt-2 text-sm text-ink-2">{a.list.find((c) => c.key === start.key)!.reason}</p>}
      {b.list.length > 1 && <Choices title="도착 분야" list={b.list.filter((c) => c.key !== start?.key)} current={end?.key} href={(key) => link(q, { t: key })} />}

      {first ? (
        <>
          <section className="mt-8" aria-labelledby="first">
            <h2 id="first" className="mb-4 text-2xl font-bold">
              {toField ? `${josa(first.steps[first.steps.length - 1].to.label, "으로/로")} 가는 길, ` : ""}환승 {first.steps.length}번
            </h2>
            <RouteDiagram steps={first.steps} tryouts={first.tryouts} week={atlas.week} />
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={tripHref(first.path)} className="bg-ink px-5 py-2.5 font-bold text-white hover:bg-ink-2">
                이 노선으로 약속 잡기
              </Link>
              {!toField && (
                <Link href={link(q, { skip: [...new Set([...q.skip, ...shown])].slice(-40).join(",") })} className="border-2 border-ink bg-sign px-5 py-2 font-bold hover:bg-ink hover:text-white">
                  다른 노선 보기
                </Link>
              )}
            </div>
          </section>
          {rest.length > 0 && (
            <section className="mt-12" aria-labelledby="rest">
              <h2 id="rest" className="text-xl font-bold">
                {toField ? "돌아가는 길" : "이런 곳에도 닿습니다"}
              </h2>
              <ul className="mt-3">
                {rest.map((p) => (
                  <li key={p.path.join()} className="border-t border-line">
                    <Link href={tripHref(p.path)} className="block py-4 hover:bg-sign">
                      <RouteStrip steps={p.steps} />
                      <span className="mt-1.5 block text-sm text-ink-2">내려서 볼 것: {p.tryouts.map((t) => t.name).join(", ")}</span>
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
    <nav aria-label={title} className="mt-4 flex flex-wrap items-center gap-2 text-[15px]">
      <span className="text-sm text-ink-2">{title}</span>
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
        {!q.from && !start ? "출발할 곳을 적어 주세요" : failed ? "이름을 찾아보지 못했습니다" : missing ? `“${missing}” 역을 찾지 못했습니다` : "이어지는 노선이 없습니다"}
      </h2>
      <p className="mt-2 text-ink-2">
        {failed
          ? "GenRank.com 검색이 지금 응답하지 않습니다. 잠시 뒤 다시 찾거나, 아래 노선에서 출발해 보세요."
          : missing || !start
            ? "이번 주 순위에 있는 분야나 이름만 찾을 수 있습니다. 더 짧은 낱말로 적거나, 아래에서 골라 보세요."
            : `${josa(atlas.fieldName(start), "은/는")} 이번 주에 다른 분야 순위와 겹치는 대상이 ${end ? "도착지까지 이어지지 않습니다" : "없습니다"}. 가까운 노선에서 출발해 보세요.`}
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
            전체 노선
          </Link>
        </li>
      </ul>
    </section>
  );
}
