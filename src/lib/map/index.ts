import "server-only";
import data from "../../../data/plans.json";
import { getAtlas } from "../atlas";
import { today } from "./discovery";
import { liveView } from "./live";
import type { MapView } from "./types";
import { viewAt, type Plans } from "./views";

export const plans = data as unknown as Plans;

/** "/station/…" → what to draw. The stored atlas answers; only a line it does not hold is read live. */
export async function getView(address: string): Promise<MapView | null> {
  let path: string[];
  try {
    path = address.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null; // broken percent-encoding
  }
  const atlas = getAtlas();
  const [kind, key, slug] = path;
  if (kind === "line" && path.length <= 3 && atlas.isLine(key)) {
    if (!atlas.isField(key)) return liveView(key, slug, today());
    // The address of a station from before its line was stored.
    if (slug !== undefined) path = ["station", slug];
  }
  return viewAt(atlas, plans, path, today());
}
