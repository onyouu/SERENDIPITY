import type { CategoryGraphResponse, CategoryQuestionsResponse, EntityOverviewResponse } from "../genrank/schemas";
import type { Taxonomy } from "./taxonomy";
import type { EdgeType, Evidence, Fragment, GEdge, GNode } from "./types";

export const nodeId = (kind: GNode["kind"], key: string) => `${kind}:${key}`;

/** Saturating transform: counts -> (0, 1). k is the count that reaches ~63%. */
export const sat = (n: number | null | undefined, k: number) => 1 - Math.exp(-Math.max(0, n ?? 0) / k);

const windowLabel = (from?: string | null, to?: string | null) =>
  to ? `${from ?? "?"} ~ ${to} (4주)` : undefined;

export class GraphStore {
  nodes = new Map<string, GNode>();
  edges = new Map<string, GEdge>();
  private adj = new Map<string, Set<string>>();

  constructor(private taxonomy?: Taxonomy) {}

  addNode(n: GNode): GNode {
    const prev = this.nodes.get(n.id);
    if (prev) {
      const merged: GNode = { ...prev, ...Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined)) };
      merged.mentions = Math.max(prev.mentions ?? 0, n.mentions ?? 0) || undefined;
      merged.expanded = prev.expanded || n.expanded;
      if (prev.categories || n.categories) merged.categories = [...new Set([...(prev.categories ?? []), ...(n.categories ?? [])])];
      this.nodes.set(n.id, merged);
      return merged;
    }
    this.nodes.set(n.id, n);
    return n;
  }

  addEdge(type: EdgeType, a: string, b: string, weight: number, evidence: Evidence): GEdge {
    // Undirected types are stored with sorted endpoints so the same relation is never duplicated.
    const undirected = type === "CO_MENTIONED_WITH";
    const [s, t] = undirected && b < a ? [b, a] : [a, b];
    const id = `${type}:${s}->${t}`;
    const prev = this.edges.get(id);
    if (prev) {
      // Keep the strongest observation; both carry real counts from the API.
      if (weight > prev.weight) this.edges.set(id, { ...prev, weight, evidence });
      return this.edges.get(id)!;
    }
    const e: GEdge = { id, type, source: s, target: t, weight: Math.max(1e-3, Math.min(1, weight)), evidence };
    this.edges.set(id, e);
    if (!this.adj.has(s)) this.adj.set(s, new Set());
    if (!this.adj.has(t)) this.adj.set(t, new Set());
    this.adj.get(s)!.add(id);
    this.adj.get(t)!.add(id);
    return e;
  }

  edgesOf(nodeIdValue: string): GEdge[] {
    return [...(this.adj.get(nodeIdValue) ?? [])].map((id) => this.edges.get(id)!);
  }

  degree(nodeIdValue: string, types?: EdgeType[]): number {
    return this.edgesOf(nodeIdValue).filter((e) => !types || types.includes(e.type)).length;
  }

  categoryNode(key: string, label?: string): GNode {
    const t = this.taxonomy?.get(key);
    return this.addNode({
      id: nodeId("category", key),
      kind: "category",
      key,
      label: label ?? t?.name ?? key,
      level: t?.level,
      top: this.taxonomy?.topOf(key),
    });
  }

  /** /categories/{key}/graph -> RANKED_IN, CO_MENTIONED_WITH, CITED_FOR */
  addCategoryGraph(g: CategoryGraphResponse) {
    const cat = this.categoryNode(g.category.key, g.category.name_ko ?? undefined);
    const win = windowLabel(g.window?.from_week, g.window?.to_week);
    const endpoint = `/categories/${g.category.key}/graph`;
    const maxAnswers = Math.max(1, ...g.nodes.map((n) => n.answers ?? 0));
    for (const n of g.nodes) {
      this.addNode({ id: nodeId("entity", n.id), kind: "entity", key: n.id, label: n.name, mentions: n.answers ?? undefined, categories: [g.category.key] });
      this.addEdge("RANKED_IN", nodeId("entity", n.id), cat.id, 0.15 + 0.85 * ((n.answers ?? 0) / maxAnswers), {
        endpoint,
        window: win,
        answers: n.answers ?? undefined,
        rank: n.rank ?? undefined,
        observed: true,
      });
    }
    for (const e of g.edges) {
      this.addEdge("CO_MENTIONED_WITH", nodeId("entity", e.a), nodeId("entity", e.b), coMentionWeight(e.answers, e.surfaces), {
        endpoint,
        window: win,
        answers: e.answers,
        questions: e.questions ?? undefined,
        surfaces: e.surfaces ?? undefined,
        observed: true,
      });
    }
    for (const d of g.sources?.domains ?? []) {
      const sid = nodeId("source", d.domain);
      this.addNode({ id: sid, kind: "source", key: d.domain, label: d.domain, domainType: d.type ?? undefined });
      this.addEdge("CITED_FOR", sid, cat.id, sat(d.answers, 20), { endpoint, window: win, answers: d.answers ?? undefined, observed: true });
    }
    return cat;
  }

  /** /categories/{key}/questions -> ASKED_IN */
  addQuestions(q: CategoryQuestionsResponse) {
    const cat = this.categoryNode(q.category.key, q.category.name_ko ?? undefined);
    for (const question of q.questions.filter((x) => x.status !== "retired")) {
      const qid = nodeId("question", question.slug);
      this.addNode({ id: qid, kind: "question", key: question.slug, label: question.text, text: question.text });
      this.addEdge("ASKED_IN", qid, cat.id, 0.5, { endpoint: `/categories/${q.category.key}/questions`, observed: true });
    }
  }

  /** /entities/{id}/overview -> RANKED_IN (every category), CO_MENTIONED_WITH, CITED_FOR */
  addOverview(o: EntityOverviewResponse) {
    const eid = nodeId("entity", o.entity.id);
    const cats = o.categories ?? [];
    const endpoint = `/entities/${o.entity.id}/overview`;
    this.addNode({
      id: eid,
      kind: "entity",
      key: o.entity.id,
      label: o.entity.name,
      mentions: o.entity.score_summary?.mentions_4w ?? undefined,
      categories: cats.map((c) => c.key),
      expanded: true,
    });
    for (const c of cats) {
      const cat = this.categoryNode(c.key, c.name_ko ?? undefined);
      this.addEdge("RANKED_IN", eid, cat.id, sat(c.mentions_4w, 12), {
        endpoint,
        mentions: c.mentions_4w ?? undefined,
        questions: c.questions ?? undefined,
        rank: c.rank ?? undefined,
        total: c.total ?? undefined,
        observed: true,
      });
    }
    for (const cm of o.co_mentions ?? []) {
      const oid = nodeId("entity", cm.id);
      this.addNode({ id: oid, kind: "entity", key: cm.id, label: cm.name });
      this.addEdge("CO_MENTIONED_WITH", eid, oid, coMentionWeight(cm.answers, cm.surfaces), {
        endpoint,
        window: "최근 4주",
        answers: cm.answers,
        questions: cm.questions ?? undefined,
        surfaces: cm.surfaces ?? undefined,
        observed: true,
      });
    }
    for (const s of (o.sources ?? []).slice(0, 6)) {
      const sid = nodeId("source", s.domain);
      this.addNode({ id: sid, kind: "source", key: s.domain, label: s.domain, domainType: s.type ?? undefined });
      this.addEdge("CITED_FOR", sid, eid, sat(s.answers, 10), { endpoint, answers: s.answers ?? undefined, surfaces: s.surfaces ?? undefined, observed: true });
    }
  }

  /** Taxonomy edges between categories already present (observed via parent_key). */
  linkTaxonomy() {
    if (!this.taxonomy) return;
    for (const n of [...this.nodes.values()]) {
      if (n.kind !== "category") continue;
      const parent = this.taxonomy.get(n.key)?.parent;
      if (parent && this.nodes.has(nodeId("category", parent))) {
        this.addEdge("CHILD_OF", n.id, nodeId("category", parent), 0.3, { endpoint: "/categories", observed: true, note: "parent_key" });
      }
    }
  }

  toFragment(): Fragment {
    return { nodes: [...this.nodes.values()], edges: [...this.edges.values()] };
  }
}

export function coMentionWeight(answers: number, surfaces?: number | null) {
  const s = surfaces ? Math.min(1, surfaces / 6) : 0.5;
  return sat(answers, 4) * (0.6 + 0.4 * s);
}
