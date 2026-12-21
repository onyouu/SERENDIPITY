import type { Metadata } from "next";
import Link from "next/link";
import { IdeaCardView } from "@/components/IdeaCardView";
import { Logo } from "@/components/Logo";
import { getApi } from "@/lib/genrank";
import { spark } from "@/lib/engine/spark";
import { verifyPath } from "@/lib/engine/verify";

type SP = Promise<Record<string, string | string[] | undefined>>;

function parse(sp: Record<string, string | string[] | undefined>) {
  const p = typeof sp.p === "string" ? sp.p.split("~").slice(0, 8) : [];
  const ok = p.length >= 3 && p.every((x) => /^(category|entity):[A-Za-z0-9_-]{1,120}$/.test(x));
  const t = typeof sp.t === "string" ? sp.t.slice(0, 120) : undefined;
  return { path: ok ? p : null, text: t };
}

async function load(sp: Record<string, string | string[] | undefined>) {
  const { path, text } = parse(sp);
  if (!path) return { error: "링크에 경로가 없거나 형식이 올바르지 않습니다." } as const;
  try {
    const api = getApi();
    const { steps, treeDistance } = await verifyPath(api, path);
    const card = await spark(api, { path: steps, treeDistance, seedText: text });
    return { card, path } as const;
  } catch (e) {
    const code = (e as Error).message;
    return {
      error: code === "PATH_UNOBSERVED" ? "이 경로의 관계를 최신 GenRank.com 데이터에서 다시 확인하지 못했습니다. 주간 측정이 바뀌면 관계가 사라질 수 있습니다." : "카드를 다시 만들지 못했습니다. 잠시 뒤 다시 열어 주세요.",
    } as const;
  }
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const r = await load(await searchParams);
  if ("card" in r && r.card) return { title: r.card.title, description: r.card.interpretation.idea.slice(0, 150) };
  return { title: "아이디어 카드" };
}

/** Shared idea card: the path is re-verified against the API every time the link is opened. */
export default async function IdeaPage({ searchParams }: { searchParams: SP }) {
  const r = await load(await searchParams);
  return (
    <div className="min-h-dvh px-4 py-6 sm:px-8">
      <header className="mx-auto flex max-w-4xl items-center justify-between">
        <Logo />
        <Link href="/" className="text-sm text-ink-2 hover:text-ink">
          나도 탐색해 보기
        </Link>
      </header>
      <main className="mx-auto mt-8 max-w-4xl">
        {"card" in r && r.card ? (
          <>
            <IdeaCardView card={r.card} />
            <p className="mt-4 text-sm text-ink-3">
              이 카드는 링크를 열 때마다 GenRank.com 데이터로 경로를 다시 확인해 만듭니다.{" "}
              <Link className="underline" href={`/explore?q=${encodeURIComponent(r.card.fields[0])}&s=${r.path[0].split(":")[1]}`}>
                이 분야에서 탐색 이어가기
              </Link>
            </p>
          </>
        ) : (
          <div role="alert" className="rounded-xl border border-line p-6">
            <p>{"error" in r ? r.error : ""}</p>
            <Link href="/" className="mt-3 inline-block underline">
              처음 화면으로
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
