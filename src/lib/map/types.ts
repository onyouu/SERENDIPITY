export type Point = [x: number, y: number];

/** What the browser draws. One shape for every zoom level, so there is one renderer. */
export interface MapView {
  /** address of this view, which is also its id: /, /area/…, /line/…, /station/…, /path/…/… */
  at: string;
  kind: "world" | "area" | "line" | "station" | "path";
  title: string;
  /** address one zoom level up */
  up: string | null;
  /** where one is, outermost first */
  crumbs: Array<{ label: string; at: string }>;
  size: [w: number, h: number];
  lines: MapLine[];
  stops: MapStop[];
  panel: Panel;
}

export interface MapLine {
  key: string;
  name: string;
  color: string;
  /** null when it is the line one is already on */
  at: string | null;
  points: Point[];
  /** where the name plate sits */
  plate: Point | null;
}

export interface MapStop {
  id: string;
  name: string;
  p: Point;
  /** colours of the lines that meet here on this map */
  colors: string[];
  /** indexes into lines */
  lines: number[];
  /** ranked in two or more fields */
  transfer: boolean;
  at: string | null;
  /** label priority, higher first */
  weight: number;
}

export interface Tag {
  name: string;
  at: string | null;
}
export interface FieldTag extends Tag {
  color: string;
  area: string;
}

/** Text beside the map. Figures stay inside `evidence`, which is folded until asked for. */
export interface Panel {
  lead: string;
  discovery?: Discovery;
  /** station: every line it stands on, with what is named beside it there */
  places?: Array<{ field: FieldTag; near: Tag[] }>;
  /** world, area, line: transfers worth seeing */
  finds?: Array<{ stop: Tag; fields: FieldTag[] }>;
  /** world: ways found on other days */
  others?: Array<{ name: string; at: string }>;
  /** pages on GenRank.com that show what is drawn here */
  sources: Source[];
  /** path: one entry per ride */
  rides?: Array<{ field: FieldTag; from: Tag; to: Tag }>;
  caution?: string;
  /** week of the figures, when they are newer than the stored map */
  week?: string;
  /** page on GenRank.com, when the stations could not be read */
  elsewhere?: string;
  evidence?: Evidence;
}

export interface Source {
  label: string;
  url: string;
}

/** A way between two names that never share a field: stops[i] and stops[i + 1] are both in fields[i]. */
export interface Discovery {
  stops: Tag[];
  fields: FieldTag[];
  at: string;
  /** YYYY-MM-DD in Korea */
  day: string;
  fact: string;
}

/** Measured by GenRank.com, shown as published. */
export interface Evidence {
  /** GenRank id, for the weekly history */
  thing?: string;
  rows: Array<{ label: string; key: string; rank: number; answers: number; url: string; near: Array<{ name: string; answers: number; url: string }> }>;
}
