import "server-only";
import data from "../../../data/plans.json";
import { getAtlas } from "../atlas";
import { today } from "./discovery";
import type { MapView } from "./types";
import { viewAt, type Plans } from "./views";

export const plans = data as unknown as Plans;

/** "/station/…" → what to draw. Everything comes from the stored atlas; no API call. */
export function getView(address: string): MapView | null {
  try {
    return viewAt(getAtlas(), plans, address.split("/").filter(Boolean).map(decodeURIComponent), today());
  } catch {
    return null; // broken percent-encoding
  }
}
