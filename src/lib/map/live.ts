import "server-only";
import { unstable_cache } from "next/cache";
import { getAtlas } from "../atlas";
import { Atlas } from "../atlas/atlas";
import { pieceOf, withPiece } from "../atlas/live";
import { getApi } from "../genrank";
import type { MapView } from "./types";
import { bare, stationAt, viewAt } from "./views";

const WEEK = 7 * 24 * 3600;

/** One call, kept for a week and shared by all visitors. A failed call is not kept. */
const read = unstable_cache(async (key: string, _week: string) => pieceOf(getAtlas().data, await getApi()!.fieldNetwork(key)), ["field"], { revalidate: WEEK });

/** A line that the weekly run has not read, or a station on it, read from GenRank.com when it is opened. */
export async function liveView(key: string, slug: string | undefined, day: string): Promise<MapView | null> {
  const base = getAtlas();
  const closed = () => (slug === undefined ? viewAt(base, {}, ["line", key], day) : null);
  if (!getApi()) return closed();
  const piece = await read(key, base.week).catch((e) => void console.error("[serendipity] live line", key, (e as Error).message));
  if (!piece) return closed();
  if (!piece.top?.length) return slug === undefined ? bare(base, key, "이번 주에는 이 분야에서 순위가 매겨진 이름이 없습니다.") : null;

  const own = new Map(Object.values(piece.things).map((t) => [stationAt(t.slug), `/line/${key}/${encodeURIComponent(t.slug)}`]));
  if (slug !== undefined && !own.has(stationAt(slug))) return null;
  const view = viewAt(new Atlas(withPiece(base.data, piece)), {}, slug === undefined ? ["line", key] : ["station", slug], day);
  if (!view) return null;
  view.panel.week = piece.week;
  // The rank history only answers for names that are stored.
  if (view.panel.evidence?.thing && !base.thing(view.panel.evidence.thing)) delete view.panel.evidence.thing;
  // Names read here have no address of their own yet; they are stations of this line.
  return JSON.parse(JSON.stringify(view), (k, v) => (k === "at" && own.get(v)) || v) as MapView;
}
