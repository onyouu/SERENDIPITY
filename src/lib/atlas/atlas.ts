import { Taxonomy } from "../engine/taxonomy";
import type { AtlasData, AtlasThing } from "./types";

export interface Crossing {
  id: string;
  thing: AtlasThing;
}

const pair = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);

/** Read model over data/atlas.json: lookups by field, by thing and by slug. */
export class Atlas {
  readonly tax: Taxonomy;
  private byField = new Map<string, Crossing[]>();
  private bySlug = new Map<string, string>();
  private pairs = new Map<string, number>();
  private parents: Set<string | null>;

  constructor(readonly data: AtlasData) {
    this.parents = new Set(Object.values(data.fields).map((f) => f.parent));
    this.tax = new Taxonomy({
      categories: Object.entries(data.fields).map(([key, f]) => ({ key, name_ko: f.ko, level: f.level, parent_key: f.parent })),
    });
    for (const [id, thing] of Object.entries(data.things)) {
      this.bySlug.set(thing.slug, id);
      const places = Object.keys(thing.in);
      if (places.length < 2) continue;
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => this.pairs.set(pair(a, b), (this.pairs.get(pair(a, b)) ?? 0) + 1)));
      for (const f of places) {
        (this.byField.get(f) ?? this.byField.set(f, []).get(f)!).push({ id, thing });
      }
    }
    for (const [f, list] of this.byField) list.sort((a, b) => a.thing.in[f][0] - b.thing.in[f][0]);
  }

  get week() {
    return this.data.week;
  }

  /** Lines whose ranking was read ahead. The others are read when somebody opens them. */
  fieldKeys(): string[] {
    return Object.keys(this.data.fields).filter((k) => this.data.fields[k].top);
  }

  /** Smallest unit of the tree, whether or not its ranking was read ahead. */
  isLine(key: string) {
    return Object.hasOwn(this.data.fields, key) && !this.parents.has(key);
  }

  lineKeys(): string[] {
    return Object.keys(this.data.fields).filter((k) => this.isLine(k));
  }

  isField(key: string) {
    return !!this.data.fields[key]?.top;
  }

  fieldName(key: string) {
    return this.data.fields[key]?.ko ?? key;
  }

  /** Parts of the tree directly below a key; the twelve areas for null. */
  children(key: string | null): string[] {
    return Object.keys(this.data.fields).filter((k) => this.data.fields[k].parent === key);
  }

  /** Lines of the map one level below a key. A group with a single field in it is that field. */
  parts(key: string | null): string[] {
    return this.children(key).map((k) => {
      let at = k;
      while (this.children(at).length === 1) at = this.children(at)[0];
      return at;
    });
  }

  /** Every field at or below a key. */
  under(key: string): string[] {
    const own = this.isField(key) ? [key] : [];
    return [...own, ...this.children(key).flatMap((k) => this.under(k))];
  }

  /** The best known things of a field, best rank first. */
  top(key: string): Crossing[] {
    return (this.data.fields[key]?.top ?? []).map((id) => ({ id, thing: this.data.things[id] }));
  }

  thing(id: string): AtlasThing | undefined {
    return this.data.things[id];
  }

  thingBySlug(slug: string): Crossing | undefined {
    const id = this.bySlug.get(slug);
    return id ? { id, thing: this.data.things[id] } : undefined;
  }

  /** Things in this field that are also ranked elsewhere, best rank first. */
  crossings(field: string): Crossing[] {
    return this.byField.get(field) ?? [];
  }

  /**
   * How many things two fields share. The category tree puts webtoons and webtoon apps in different
   * areas; thirty shared names say they are the same place, one says the tie is a find.
   */
  shared(a: string, b: string): number {
    return this.pairs.get(pair(a, b)) ?? 0;
  }
}
