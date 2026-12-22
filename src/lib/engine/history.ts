import type { EntityOverviewResponse } from "../genrank/schemas";

export interface RankLine {
  field: string;
  points: Array<{ week: string; rank: number }>;
}

const major = (v?: string | null) => (v ?? "").split(".")[0];

/**
 * Weekly ranks per field, oldest first. GenRank.com says ranks computed under different major
 * versions of its method are not comparable, so only weeks of the latest major version are kept.
 */
export function rankHistory(o: EntityOverviewResponse): RankLine[] {
  return (o.trend ?? []).flatMap((t) => {
    const sorted = [...t.points].sort((a, b) => a.week_start.localeCompare(b.week_start));
    const now = major(sorted[sorted.length - 1]?.methodology_version);
    const points = sorted.filter((p) => p.rank != null && major(p.methodology_version) === now).map((p) => ({ week: p.week_start, rank: p.rank! }));
    return points.length ? [{ field: t.category.key, points }] : [];
  });
}
