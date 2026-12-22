import "server-only";
import data from "../../../data/atlas.json";
import { Atlas } from "./atlas";
import type { AtlasData } from "./types";

let atlas: Atlas | null = null;

/** The committed weekly atlas. Reading it costs no API call and needs no key. */
export function getAtlas(): Atlas {
  return (atlas ??= new Atlas(data as unknown as AtlasData));
}
