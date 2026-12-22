import type { CategoryGraphResponse } from "../genrank/schemas";
import { buildAtlas } from "./build";
import type { AtlasData } from "./types";

/** What one field adds to the stored atlas when it is read after the weekly run. */
export type Piece = Pick<AtlasData, "week" | "things"> & { key: string; top?: string[] };

/** Keeps the same small part of a field as the weekly run does, and every name the map already has. */
export function pieceOf(base: AtlasData, graph: CategoryGraphResponse): Piece {
  const key = graph.category.key;
  const read = buildAtlas({
    week: base.week,
    categories: { categories: Object.entries(base.fields).map(([k, f]) => ({ key: k, name_ko: f.ko, level: f.level, parent_key: f.parent })) },
    models: { models: [] },
    graphs: [graph],
    keep: base.things,
  });
  return { key, week: read.window.to, things: read.things, top: read.fields[key]?.top };
}

/** The stored atlas with one more field on it. The stored one is left as it is. */
export function withPiece(base: AtlasData, piece: Piece): AtlasData {
  const things = { ...base.things };
  for (const [id, t] of Object.entries(piece.things)) {
    const old = things[id];
    things[id] = old ? { ...old, in: { ...old.in, ...t.in }, near: { ...old.near, ...t.near } } : t;
  }
  return { ...base, things, fields: { ...base.fields, [piece.key]: { ...base.fields[piece.key], top: piece.top } } };
}
