import type { Taxonomy } from "./taxonomy";
import type { Fragment, TopField } from "./types";

/** Adds drawing hints: top-level field and taxonomy novelty relative to the seeds. */
export function annotate<T extends Fragment>(f: T, tax: Taxonomy, seeds: string[]): T {
  for (const n of f.nodes) {
    if (n.kind === "category") {
      n.top = tax.topOf(n.key);
      n.level = tax.get(n.key)?.level ?? n.level;
      n.novelty = seeds.length ? Math.min(...seeds.map((s) => tax.novelty(s, n.key))) : undefined;
    } else if (n.kind === "entity" && n.categories?.length) {
      n.top = tax.topOf(n.categories[0]);
    }
  }
  return f;
}

export function topFields(tax: Taxonomy): TopField[] {
  return tax
    .all()
    .filter((c) => !c.parent || !tax.get(c.parent))
    .sort((a, b) => b.brands - a.brands || a.key.localeCompare(b.key))
    .slice(0, 16)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((c) => ({ key: c.key, label: c.name }));
}
