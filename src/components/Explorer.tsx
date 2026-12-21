"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IdeaCard } from "@/lib/engine/spark";
import type { Discovery, GEdge, GNode, PathStep, SeedCandidate, TopField } from "@/lib/engine/types";
import { Atlas } from "./atlas/Atlas";
import { placeNodes, type Pt } from "./atlas/layout";
import { IdeaCardView, PathStrip } from "./IdeaCardView";
import { Logo } from "./Logo";
import { ScoreBars } from "./ScoreBars";
import { SampleBadge } from "./SourceLine";
import { saveNote } from "./notes";
import { cardToMarkdown } from "@/lib/engine/cardText";
import { josa } from "@/lib/engine/josa";

const DIAL = [
  { v: 0, label: "익숙한 연결", hint: "많이 언급되는 대상을 따라 가까운 분야로" },
  { v: 0.5, label: "균형 잡힌 탐색", hint: "근거는 지키면서 한 걸음 더 멀리" },
  { v: 1, label: "예상 밖의 연결", hint: "허브를 피하고 먼 분야로 건너가는 경로 우선" },
] as const;

interface WanderRes {
  seeds: GNode[];
  discoveries: Discovery[];
  fragment: { nodes: GNode[]; edges: GEdge[] };
  tops: TopField[];
  trace: string[];
  calls: number;
  mode: "live" | "sample";
}
interface BridgeRes {
  from: string;
  to: string;
  paths: Array<{ steps: PathStep[]; strength: number; why: string }>;
  sharedSources: Array<{ domain: string; type?: string; answersA: number; answersB: number }>;
  fragment: { nodes: GNode[]; edges: GEdge[] };
  tops: TopField[];
  treeDistance: number;
  trace: string[];
  mode: "live" | "sample";
}
interface Snapshot {
  seeds: string[];
  w: number;
  res: WanderRes;
  nodes: GNode[];
  edges: GEdge[];
  positions: Array<[string, Pt]>;
}

async function getJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body?.error ?? `요청에 실패했습니다 (${r.status}).`);
  return body as T;
}

const pathIdsOf = (steps: PathStep[]) => steps.map((s) => s.node.id);

function edgeSentence(e: GEdge, label: (id: string) => string): string {
  const a = label(e.source);
  const b = label(e.target);
  if (e.type === "CO_MENTIONED_WITH") return `${a} — ${b}: 같은 AI 답변 ${e.evidence.answers ?? "?"}건${e.evidence.surfaces ? `, AI 서비스 ${e.evidence.surfaces}곳` : ""}`;
  if (e.type === "RANKED_IN") {
    const n = e.evidence.mentions ?? e.evidence.answers;
    return `${a} → ${b}: 언급 ${n ?? "?"}회${e.evidence.rank ? `, 순위 ${e.evidence.rank}${e.evidence.total ? `/${e.evidence.total}` : ""}` : ""}`;
  }
  return `${a} — ${b}`;
}

type SeedResult = { candidates: SeedCandidate[]; mode: "live" | "sample" };

export function Explorer({
  initialQuery,
  initialSeed,
  initialW,
  initialSeedResult,
}: {
  initialQuery: string;
  initialSeed?: string;
  initialW?: number;
  /** Seed matching done on the server, so the first paint already names the starting field. */
  initialSeedResult?: SeedResult;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [draft, setDraft] = useState(initialQuery);
  const [candidates, setCandidates] = useState<SeedCandidate[]>(initialSeedResult?.candidates ?? []);
  const [seeds, setSeeds] = useState<string[]>(
    initialSeed ? [initialSeed] : initialSeedResult?.candidates[0] ? [initialSeedResult.candidates[0].key] : [],
  );
  const [w, setW] = useState<number>(initialW ?? 0.5);
  const [res, setRes] = useState<WanderRes | null>(null);
  const [prevTargets, setPrevTargets] = useState<Set<string> | null>(null);
  const [change, setChange] = useState<{ added: number; kept: number; novelty: [number, number] } | null>(null);
  const [nodes, setNodes] = useState<Map<string, GNode>>(new Map());
  const [edges, setEdges] = useState<Map<string, GEdge>>(new Map());
  const [positions, setPositions] = useState<Map<string, Pt>>(new Map());
  const [tops, setTops] = useState<TopField[]>([]);
  const [active, setActive] = useState<{ kind: "discovery" | "bridge"; index: number } | null>(null);
  const [selected, setSelected] = useState<string | undefined>();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [bridge, setBridge] = useState<BridgeRes | null>(null);
  const bridgeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!bridge) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    bridgeRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [bridge]);
  const [bridgeDraft, setBridgeDraft] = useState("");
  const [bridgeChoices, setBridgeChoices] = useState<SeedCandidate[]>([]);
  const [card, setCard] = useState<{ card: IdeaCard; path: string[] } | null>(null);
  const [mode, setMode] = useState<"live" | "sample" | null>(null);
  const [pathKey, setPathKey] = useState("0");
  const [live, setLive] = useState("");

  const seedIds = useMemo(() => seeds.map((s) => `category:${s}`), [seeds]);
  const seedTop = useMemo(() => {
    const n = nodes.get(seedIds[0] ?? "");
    return n?.top;
  }, [nodes, seedIds]);

  const label = useCallback((id: string) => nodes.get(id)?.label ?? id.split(":").slice(1).join(":"), [nodes]);

  const activePath: PathStep[] | null = useMemo(() => {
    if (!active) return null;
    if (active.kind === "discovery") return res?.discoveries[active.index]?.path ?? null;
    return bridge?.paths[active.index]?.steps ?? null;
  }, [active, res, bridge]);
  const pathIds = useMemo(() => (activePath ? pathIdsOf(activePath) : []), [activePath]);

  const updateUrl = useCallback((q: string, s: string[], wv: number) => {
    const u = new URL(window.location.href);
    u.searchParams.set("q", q);
    if (s.length) u.searchParams.set("s", s.join(","));
    u.searchParams.set("w", String(wv));
    window.history.replaceState(null, "", u.toString());
  }, []);

  const mergeFragment = useCallback(
    (frag: { nodes: GNode[]; edges: GEdge[] }, opts: { replace?: boolean; seedList: string[]; tops: TopField[]; origin?: string }) => {
      const nextNodes = new Map(opts.replace ? [] : nodes);
      for (const n of frag.nodes) nextNodes.set(n.id, { ...nextNodes.get(n.id), ...n });
      const nextEdges = new Map(opts.replace ? [] : edges);
      for (const e of frag.edges) nextEdges.set(e.id, e);
      const keepPos = new Map([...positions].filter(([id]) => nextNodes.has(id)));
      const seedTopNow = nextNodes.get(`category:${opts.seedList[0]}`)?.top;
      const pos = placeNodes([...nextNodes.values()], [...nextEdges.values()], keepPos, {
        tops: opts.tops,
        seedIds: opts.seedList.map((s) => `category:${s}`),
        seedTop: seedTopNow,
        origin: opts.origin,
      });
      setNodes(nextNodes);
      setEdges(nextEdges);
      setPositions(pos);
    },
    [nodes, edges, positions],
  );

  const runWander = useCallback(
    async (seedList: string[], wv: number, opts: { pushHistory?: boolean; seenList?: string[] } = {}) => {
      setBusy("wander");
      setError(null);
      try {
        const params = new URLSearchParams({ seeds: seedList.join(","), w: String(wv) });
        const seenList = opts.seenList ?? [];
        if (seenList.length) params.set("seen", seenList.slice(-40).join(","));
        const r = await getJSON<WanderRes>(`/api/wander?${params}`);
        if (opts.pushHistory !== false && res) {
          setHistory((h) => [...h.slice(-19), { seeds, w, res, nodes: [...nodes.values()], edges: [...edges.values()], positions: [...positions] }]);
        }
        const sameSeed = seedList.join(",") === seeds.join(",") && res;
        setPrevTargets(sameSeed ? new Set(res!.discoveries.map((d) => d.target.key)) : null);
        if (sameSeed) {
          const before = new Set(res!.discoveries.map((d) => d.target.key));
          const avg = (ds: Discovery[]) => (ds.length ? ds.reduce((n, d) => n + d.score.novelty, 0) / ds.length : 0);
          const added = r.discoveries.filter((d) => !before.has(d.target.key)).length;
          setChange({ added, kept: r.discoveries.length - added, novelty: [avg(res!.discoveries), avg(r.discoveries)] });
        } else setChange(null);
        setRes(r);
        setTops(r.tops);
        setMode(r.mode);
        setBridge(null);
        mergeFragment(r.fragment, { replace: true, seedList, tops: r.tops });
        setActive(r.discoveries.length ? { kind: "discovery", index: 0 } : null);
        setSelected(r.discoveries[0]?.target.id);
        setPathKey(String(Date.now()));
        setLive(`${r.discoveries.length}개의 연결을 발견했습니다.`);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [res, seeds, w, nodes, edges, positions, mergeFragment],
  );

  // Initial seed matching.
  const startedRef = useRef(false);
  const startQuery = useCallback(
    async (q: string, preferSeed?: string, preset?: SeedResult) => {
      setBusy("seed");
      setError(null);
      setCard(null);
      try {
        const r = preset ?? (await getJSON<SeedResult>(`/api/seed?q=${encodeURIComponent(q)}`));
        setCandidates(r.candidates);
        setMode(r.mode);
        const first = preferSeed && r.candidates.some((c) => c.key === preferSeed) ? preferSeed : preferSeed ?? r.candidates[0]?.key;
        if (!first) {
          setBusy(null);
          setError("이 문장과 이어지는 분야를 찾지 못했습니다. 더 짧은 낱말(예: 음악, 여행, 공부)로 다시 적어 보세요.");
          return;
        }
        setSeeds([first]);
        setSeen([]);
        setHistory([]);
        updateUrl(q, [first], w);
        setBusy(null);
        await runWander([first], w, { pushHistory: false });
      } catch (e) {
        setError((e as Error).message);
        setBusy(null);
      }
    },
    [runWander, updateUrl, w],
  );

  useEffect(() => {
    if (startedRef.current || !initialQuery) return;
    startedRef.current = true;
    void startQuery(initialQuery, initialSeed, initialSeedResult);
  }, [initialQuery, initialSeed, initialSeedResult, startQuery]);

  const chooseSeed = (key: string) => {
    setSeeds([key]);
    setSeen([]);
    updateUrl(query, [key], w);
    void runWander([key], w);
  };

  const changeDial = (v: number) => {
    setW(v);
    updateUrl(query, seeds, v);
    if (seeds.length) void runWander(seeds, v);
  };

  const wanderAgain = () => {
    const nextSeen = [...new Set([...seen, ...(res?.discoveries.map((d) => d.target.key) ?? [])])];
    setSeen(nextSeen);
    void runWander(seeds, w, { seenList: nextSeen });
  };

  const goBack = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setSeeds(last.seeds);
    setW(last.w);
    setRes(last.res);
    setTops(last.res.tops);
    setNodes(new Map(last.nodes.map((n) => [n.id, n])));
    setEdges(new Map(last.edges.map((e) => [e.id, e])));
    setPositions(new Map(last.positions));
    setBridge(null);
    setActive(last.res.discoveries.length ? { kind: "discovery", index: 0 } : null);
    setPathKey(String(Date.now()));
    updateUrl(query, last.seeds, last.w);
  };

  const expand = async (id: string) => {
    setBusy("expand");
    setError(null);
    try {
      const r = await getJSON<{ nodes: GNode[]; edges: GEdge[]; center: string }>(`/api/expand?node=${encodeURIComponent(id)}&seeds=${seeds.join(",")}`);
      mergeFragment(r, { seedList: seeds, tops, origin: id });
      setSelected(id);
      setLive(`${label(id)} 주변에서 ${r.nodes.length - 1}개의 대상을 펼쳤습니다.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const findBridgeTargets = async () => {
    if (bridgeDraft.trim().length < 2) {
      setError("이어 볼 분야를 두 글자 이상 적어 주세요.");
      return;
    }
    setBusy("bridge");
    setError(null);
    try {
      const r = await getJSON<{ candidates: SeedCandidate[] }>(`/api/seed?q=${encodeURIComponent(bridgeDraft.trim())}`);
      const choices = r.candidates.filter((c) => !seeds.includes(c.key)).slice(0, 4);
      setBridgeChoices(choices);
      if (!choices.length) setError("이어 볼 분야를 찾지 못했습니다. 다른 낱말로 적어 보세요.");
      else await runBridge(choices[0].key);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const runBridge = async (to: string) => {
    if (!seeds[0]) return;
    setBusy("bridge");
    setError(null);
    try {
      const r = await getJSON<BridgeRes>(`/api/bridge?from=${seeds[0]}&to=${to}`);
      setBridge(r);
      mergeFragment(r.fragment, { seedList: seeds, tops: r.tops.length ? r.tops : tops });
      if (r.paths.length) {
        setActive({ kind: "bridge", index: 0 });
        setSelected(`category:${to}`);
        setPathKey(String(Date.now()));
      }
      setLive(r.paths.length ? `두 분야를 잇는 경로 ${r.paths.length}개를 찾았습니다.` : "관측된 관계로 이어지는 경로를 찾지 못했습니다.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const [includeText, setIncludeText] = useState(true);
  const makeCard = async (steps: PathStep[]) => {
    setBusy("spark");
    setError(null);
    try {
      const path = pathIdsOf(steps);
      const r = await getJSON<{ card: IdeaCard; path: string[] }>("/api/spark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, seedText: includeText ? query : undefined }),
      });
      setCard(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const selectedNode = selected ? nodes.get(selected) : undefined;
  const selectedEdges = useMemo(
    () =>
      selected
        ? [...edges.values()]
            .filter((e) => (e.source === selected || e.target === selected) && (e.type === "RANKED_IN" || e.type === "CO_MENTIONED_WITH"))
            .sort((a, b) => b.weight - a.weight)
            .slice(0, 6)
        : [],
    [edges, selected],
  );
  const seedLabel = seeds.map((s) => nodes.get(`category:${s}`)?.label ?? candidates.find((c) => c.key === s)?.label ?? s).join(", ");

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 lg:px-6">
        <Logo />
        <form
          className="order-3 flex w-full items-center gap-2 lg:order-none lg:ml-4 lg:w-auto lg:flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim().length < 2) {
              setError("관심사를 두 글자 이상 적어 주세요.");
              return;
            }
            setQuery(draft.trim());
            void startQuery(draft.trim());
          }}
        >
          <label htmlFor="seed-input" className="sr-only">
            탐색을 시작할 관심사
          </label>
          <input
            id="seed-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={200}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-ink-3"
            placeholder="관심사나 고민을 적어 보세요"
          />
          <button type="submit" className="shrink-0 rounded-lg bg-amber px-3 py-2 text-sm font-semibold text-space disabled:opacity-50" disabled={busy !== null}>
            새로 시작
          </button>
        </form>
        <div className="ml-auto flex items-center gap-3 text-xs text-ink-3">
          {mode === "sample" && <SampleBadge />}
          <Link href="/notes" className="hover:text-ink">
            별자리 노트
          </Link>
          <Link href="/about" className="hover:text-ink">
            작동 방식
          </Link>
        </div>
      </header>

      <p className="sr-only" aria-live="polite">
        {live}
      </p>

      <main className="grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-clip">
        <section className="relative h-[56vh] min-h-[340px] overflow-hidden border-b border-line lg:h-auto lg:border-b-0 lg:border-r" aria-label="탐색 지도">
          {nodes.size > 0 ? (
            <Atlas
              className="absolute inset-0"
              nodes={[...nodes.values()]}
              edges={[...edges.values()]}
              positions={positions}
              tops={tops}
              seedIds={seedIds}
              seedTop={seedTop}
              pathIds={pathIds}
              pathKey={pathKey}
              selectedId={selected}
              onSelect={setSelected}
              onExpand={expand}
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-sm text-ink-3">{busy ? "관계망을 읽는 중입니다" : "관심사를 적으면 지도가 그려집니다"}</div>
          )}
          {busy && nodes.size > 0 && (
            <p className="absolute top-3 left-3 rounded bg-surface/90 px-2 py-1 text-xs text-ink-2" role="status">
              {busy === "spark" ? "아이디어 카드를 쓰는 중" : busy === "bridge" ? "두 분야 사이를 찾는 중" : busy === "expand" ? "펼치는 중" : "관계망을 걷는 중"}
            </p>
          )}
          <p className="pointer-events-none absolute bottom-3 left-3 hidden max-w-xs text-[11px] leading-snug text-ink-3 sm:block">
            가운데가 시작 분야입니다. 바깥 고리일수록 분류 체계에서 먼 분야이고, 별은 분야, 점은 AI 답변에 등장한 대상입니다. 점을 두 번 누르면 펼쳐집니다.
          </p>
        </section>

        <aside className="scrollbar-thin relative flex min-h-0 flex-col gap-6 overflow-y-auto px-4 py-5 lg:h-full lg:px-6" aria-label="발견 목록">
          {error && (
            <div role="alert" className="rounded-lg border border-danger/50 bg-danger/10 p-3 text-sm text-ink">
              {error}
              {seeds.length > 0 && (
                <button type="button" className="ml-2 underline" onClick={() => runWander(seeds, w)}>
                  다시 시도
                </button>
              )}
            </div>
          )}

          <section aria-labelledby="seed-h">
            <h2 id="seed-h" className="text-sm text-ink-3">
              시작 분야
            </h2>
            <p className="serif mt-1 text-2xl">{seedLabel || (busy === "seed" ? "찾는 중" : "—")}</p>
            {candidates.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="다른 시작 분야">
                {candidates.slice(0, 6).map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => chooseSeed(c.key)}
                    aria-pressed={seeds.includes(c.key)}
                    title={c.reasons.map((r) => r.detail).join("\n")}
                    className={`rounded-full border px-2.5 py-1 text-xs ${seeds.includes(c.key) ? "border-amber text-amber" : "border-line text-ink-2 hover:border-ink-3"}`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
            {candidates[0] && seeds[0] && (
              <p className="mt-2 text-xs text-ink-3">
                고른 이유: {candidates.find((c) => c.key === seeds[0])?.reasons.slice(0, 2).map((r) => r.detail).join(", ")}
              </p>
            )}
          </section>

          <section aria-labelledby="dial-h">
            <h2 id="dial-h" className="text-sm text-ink-3">
              탐색 성향
            </h2>
            <div className="mt-2 grid grid-cols-3 rounded-lg border border-line p-1" role="radiogroup" aria-labelledby="dial-h">
              {DIAL.map((d) => (
                <button
                  key={d.v}
                  type="button"
                  role="radio"
                  aria-checked={w === d.v}
                  disabled={busy !== null || !seeds.length}
                  onClick={() => changeDial(d.v)}
                  className={`rounded-md px-1 py-2 text-xs sm:text-sm ${w === d.v ? "bg-surface-2 text-ink" : "text-ink-3 hover:text-ink-2"}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-ink-3">{DIAL.find((d) => d.v === w)?.hint}</p>
            {change && (
              <p className="mt-1.5 text-xs text-ink-2" role="status">
                바로 전 결과와 비교: 새로 나타난 분야 {change.added}개, 이어진 분야 {change.kept}개, 평균 새로움{" "}
                {Math.round(change.novelty[0] * 100)} → {Math.round(change.novelty[1] * 100)}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={wanderAgain} disabled={busy !== null || !seeds.length} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink disabled:opacity-50">
                다른 연결 찾기
              </button>
              <button type="button" onClick={goBack} disabled={!history.length || busy !== null} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink disabled:opacity-40">
                이전 탐색으로
              </button>
            </div>
          </section>

          <section aria-labelledby="disc-h">
            <h2 id="disc-h" className="text-sm text-ink-3">
              발견한 연결 {res ? `${res.discoveries.length}` : ""}
            </h2>
            {res && res.discoveries.length === 0 && (
              <p className="mt-2 text-sm text-ink-2">이 분야에서는 관측된 관계로 다른 분야에 닿지 못했습니다. 다른 시작 분야를 고르거나 탐색 성향을 바꿔 보세요.</p>
            )}
            <ol className="mt-2 space-y-3">
              {res?.discoveries.map((d, i) => {
                const isActive = active?.kind === "discovery" && active.index === i;
                const isNew = prevTargets && !prevTargets.has(d.target.key);
                return (
                  <li key={d.target.id}>
                    <div className={`rounded-xl border p-3.5 ${isActive ? "border-amber/70 bg-surface" : "border-line hover:border-ink-3"}`}>
                      <button
                        type="button"
                        className="w-full text-left"
                        onClick={() => {
                          setActive({ kind: "discovery", index: i });
                          setSelected(d.target.id);
                          setPathKey(String(Date.now()));
                        }}
                        aria-pressed={isActive}
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="serif text-lg">{d.target.label}</span>
                          {isNew && <span className="shrink-0 text-[11px] text-amber">새로 나타남</span>}
                        </span>
                        <span className="mt-2 block">
                          <PathStrip path={d.path.map((s) => ({ label: s.node.label, kind: s.node.kind }))} />
                        </span>
                        <span className="mt-2 block text-[13px] leading-relaxed text-ink-2">{d.why}</span>
                      </button>
                      <div className="mt-3">
                        <ScoreBars score={d.score} />
                      </div>
                      <button
                        type="button"
                        onClick={() => makeCard(d.path)}
                        disabled={busy !== null}
                        className="mt-3 w-full rounded-lg bg-amber/90 py-2 text-sm font-semibold text-space hover:bg-amber disabled:opacity-50"
                      >
                        이 연결로 아이디어 만들기
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-labelledby="bridge-h">
            <h2 id="bridge-h" className="text-sm text-ink-3">
              두 분야 잇기
            </h2>
            <p className="mt-1 text-xs text-ink-3">멀리 떨어진 분야를 적으면, {seedLabel || "시작 분야"}에서 그곳까지 관측된 관계만으로 이어지는 경로를 찾습니다.</p>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void findBridgeTargets();
              }}
            >
              <label htmlFor="bridge-input" className="sr-only">
                이어 볼 분야
              </label>
              <input
                id="bridge-input"
                value={bridgeDraft}
                onChange={(e) => setBridgeDraft(e.target.value)}
                maxLength={100}
                placeholder="예: 진화, 음악, 여행"
                className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm"
              />
              <button type="submit" disabled={busy !== null || !seeds.length} className="rounded-lg border border-line px-3 py-2 text-sm text-ink-2 hover:text-ink disabled:opacity-50">
                잇기
              </button>
            </form>
            {bridgeChoices.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {bridgeChoices.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => runBridge(c.key)}
                    aria-pressed={bridge?.to === c.key}
                    className={`rounded-full border px-2.5 py-1 text-xs ${bridge?.to === c.key ? "border-blue text-blue" : "border-line text-ink-2"}`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
            {bridge && (
              <div ref={bridgeRef} className="mt-3 scroll-mt-4 space-y-3">
                {bridge.paths.length === 0 && (
                  <p className="text-sm text-ink-2">
                    관측된 관계만으로는 두 분야가 이어지지 않았습니다. 위의 다른 시작 분야를 고르거나, 발견한 연결 가운데 하나에서 다시 시작해 이어 보세요.
                    {bridge.sharedSources.length > 0 && ` 다만 두 분야 모두 ${josa(bridge.sharedSources.map((s) => s.domain).join(", "), "을/를")} 인용합니다 (약한 근거).`}
                  </p>
                )}
                {bridge.paths.map((p, i) => {
                  const isActive = active?.kind === "bridge" && active.index === i;
                  return (
                    <div key={i} className={`rounded-xl border p-3.5 ${isActive ? "border-amber/70 bg-surface" : "border-line"}`}>
                      <button
                        type="button"
                        className="w-full text-left"
                        aria-pressed={isActive}
                        onClick={() => {
                          setActive({ kind: "bridge", index: i });
                          setPathKey(String(Date.now()));
                        }}
                      >
                        <PathStrip path={p.steps.map((s) => ({ label: s.node.label, kind: s.node.kind }))} />
                        <span className="mt-2 block text-[13px] text-ink-2">{p.why}</span>
                      </button>
                      <button type="button" onClick={() => makeCard(p.steps)} disabled={busy !== null} className="mt-3 w-full rounded-lg bg-amber/90 py-2 text-sm font-semibold text-space disabled:opacity-50">
                        이 다리로 아이디어 만들기
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {selectedNode && (
            <section aria-labelledby="insp-h" className="rounded-xl border border-line p-3.5">
              <h2 id="insp-h" className="text-sm text-ink-3">
                {selectedNode.kind === "category" ? "분야" : "대상"}
              </h2>
              <p className="serif mt-0.5 text-xl">{selectedNode.label}</p>
              {selectedEdges.length > 0 && (
                <ul className="mt-2 space-y-1 text-[13px] text-ink-2">
                  {selectedEdges.map((e) => (
                    <li key={e.id}>
                      {edgeSentence(e, label)}
                      <span className="block text-[11px] text-ink-3">{e.evidence.endpoint}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => expand(selectedNode.id)} disabled={busy !== null} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink disabled:opacity-50">
                  주변 펼치기
                </button>
                {selectedNode.kind === "category" && !seeds.includes(selectedNode.key) && (
                  <button type="button" onClick={() => chooseSeed(selectedNode.key)} disabled={busy !== null} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-2 hover:text-ink disabled:opacity-50">
                    여기서 다시 시작
                  </button>
                )}
              </div>
            </section>
          )}

          {res && (
            <details className="text-xs text-ink-3">
              <summary className="cursor-pointer">이번 탐색은 이렇게 걸었습니다</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                {[...res.trace, ...(bridge?.trace ?? [])].map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ol>
              <p className="mt-2">GenRank.com API 호출 {res.calls}회 (나머지는 캐시)</p>
            </details>
          )}

          <footer className="mt-auto border-t border-line pt-3 text-xs text-ink-3">
            출처: GenRank.com. 함께 언급되었다는 관측은 기능이 비슷하거나 인과관계가 있다는 뜻이 아닙니다.
          </footer>
        </aside>
      </main>

      {card && (
        <CardDialog
          card={card.card}
          path={card.path}
          includeText={includeText}
          setIncludeText={setIncludeText}
          query={query}
          onClose={() => setCard(null)}
        />
      )}
    </div>
  );
}

function CardDialog({
  card,
  path,
  onClose,
  query,
  includeText,
  setIncludeText,
}: {
  card: IdeaCard;
  path: string[];
  onClose: () => void;
  query: string;
  includeText: boolean;
  setIncludeText: (v: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) {
      d.showModal();
      d.scrollTop = 0;
      d.querySelector<HTMLElement>("h2")?.focus();
    }
  }, []);
  const shareUrl = () => {
    const u = new URL("/idea", window.location.origin);
    u.searchParams.set("p", path.join("~"));
    if (includeText && query) u.searchParams.set("t", query.slice(0, 120));
    return u.toString();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setMsg("링크를 복사했습니다.");
    } catch {
      setMsg(shareUrl());
    }
  };
  const copyText = async () => {
    const text = cardToMarkdown(card, shareUrl());
    try {
      await navigator.clipboard.writeText(text);
      setMsg("카드 내용을 텍스트로 복사했습니다.");
    } catch {
      setMsg("복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.");
    }
  };
  const save = () => {
    saveNote({ id: card.id, title: card.title, fields: card.fields, path, url: shareUrl(), savedAt: new Date().toISOString(), sample: card.sample });
    setMsg("별자리 노트에 저장했습니다.");
  };
  const download = async () => {
    const el = document.getElementById("idea-card");
    if (!el) return;
    const { toPng } = await import("html-to-image");
    const url = await toPng(el, { pixelRatio: 2, backgroundColor: "#0b1020" });
    const a = document.createElement("a");
    a.href = url;
    a.download = `serendipity-${card.id}.png`;
    a.click();
    setMsg("이미지를 저장했습니다.");
  };
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(860px,calc(100vw_-_24px))] max-h-[calc(100dvh_-_24px)] overflow-y-auto rounded-2xl bg-transparent p-0 text-ink backdrop:bg-space/80"
      aria-label="아이디어 카드"
    >
      <IdeaCardView card={card} id="idea-card" />
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 p-3">
        <button type="button" onClick={save} className="rounded-lg bg-amber px-3 py-2 text-sm font-semibold text-space">
          노트에 저장
        </button>
        <button type="button" onClick={copy} className="rounded-lg border border-line px-3 py-2 text-sm">
          공유 링크 복사
        </button>
        <button type="button" onClick={copyText} className="rounded-lg border border-line px-3 py-2 text-sm">
          텍스트로 복사
        </button>
        <button type="button" onClick={download} className="rounded-lg border border-line px-3 py-2 text-sm">
          이미지로 저장
        </button>
        <label className="flex items-center gap-1.5 text-xs text-ink-2">
          <input type="checkbox" checked={includeText} onChange={(e) => setIncludeText(e.target.checked)} />
          공유 링크에 내 문장 포함
        </label>
        <span className="text-xs text-ink-2" role="status">
          {msg}
        </span>
        <button type="button" onClick={() => ref.current?.close()} className="ml-auto rounded-lg border border-line px-3 py-2 text-sm">
          닫기
        </button>
      </div>
    </dialog>
  );
}
