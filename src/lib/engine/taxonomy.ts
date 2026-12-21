import type { CategoriesResponse } from "../genrank/schemas";

export interface TaxNode {
  key: string;
  name: string;
  nameEn?: string;
  level: number;
  parent?: string;
  brands: number;
  questions: number;
}

/** Category tree from GET /categories (parent_key). Used for novelty: how far two fields sit apart. */
export class Taxonomy {
  private byKey = new Map<string, TaxNode>();

  constructor(res: CategoriesResponse) {
    for (const c of res.categories) {
      this.byKey.set(c.key, {
        key: c.key,
        name: c.name_ko ?? c.name_en ?? c.key,
        nameEn: c.name_en ?? undefined,
        level: c.level ?? 1,
        parent: c.parent_key ?? undefined,
        brands: c.brands ?? 0,
        questions: c.questions ?? 0,
      });
    }
  }

  get size() {
    return this.byKey.size;
  }

  get(key: string) {
    return this.byKey.get(key);
  }

  all() {
    return [...this.byKey.values()];
  }

  /** Root first. */
  chain(key: string): string[] {
    const out: string[] = [];
    let cur: string | undefined = key;
    const guard = new Set<string>();
    while (cur && this.byKey.has(cur) && !guard.has(cur)) {
      guard.add(cur);
      out.unshift(cur);
      cur = this.byKey.get(cur)!.parent;
    }
    return out.length ? out : [key];
  }

  topOf(key: string): string {
    return this.chain(key)[0];
  }

  /** Hops between two categories through their lowest common ancestor (virtual root if none). */
  distance(a: string, b: string): number {
    if (a === b) return 0;
    const ca = this.chain(a);
    const cb = this.chain(b);
    let i = 0;
    while (i < ca.length && i < cb.length && ca[i] === cb[i]) i++;
    return ca.length - i + (cb.length - i);
  }

  /** Distance normalised to [0, 1]: 1 means the two only meet at the root. */
  novelty(a: string, b: string): number {
    const d = this.distance(a, b);
    const max = this.chain(a).length + this.chain(b).length;
    return max === 0 ? 0 : d / max;
  }

  isAncestor(anc: string, key: string) {
    return this.chain(key).includes(anc) && anc !== key;
  }
}
