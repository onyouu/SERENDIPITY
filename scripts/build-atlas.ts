/**
 * Builds data/atlas.json, the weekly map Serendipity walks on.
 *
 *   GENRANK_API_KEY=grk_... npm run atlas            # about 230 calls, 9 minutes at 28 a minute
 *   npm run atlas -- --force         # same week again, after editing data/fields.json
 *   npm run atlas -- --from-cache    # rebuild from .atlas-cache without any call
 *
 * GenRank.com publishes a new Korean edition once a week and asks readers to keep what they read and
 * show it from their own store, so visitors never spend API quota on walking.
 *
 * What is kept is what the map draws, not the index: things ranked in two or more of the fields in
 * data/fields.json, plus the ten best known things of each field. Raw responses stay in .atlas-cache
 * (git-ignored). A run that was stopped continues where it left off.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createApi } from "../src/lib/genrank/api";
import { GenRankClient, httpTransport } from "../src/lib/genrank/client";
import { CategoriesResponse, CategoryGraphResponse, ModelsResponse, RunsResponse } from "../src/lib/genrank/schemas";
import { buildAtlas } from "../src/lib/atlas/build";
import type { AtlasData } from "../src/lib/atlas/types";

const CACHE = ".atlas-cache";
const OUT = "data/atlas.json";
const GAP_MS = 2150; // the contest key allows 30 calls a minute
const offline = process.argv.includes("--from-cache");
const key = process.env.GENRANK_API_KEY?.trim();
if (!key && !offline) {
  console.error("GENRANK_API_KEY is not set");
  process.exit(1);
}

const client = new GenRankClient({ transport: httpTransport(key ?? "", 0), concurrency: 1, maxWaitMs: 70_000 });
const api = createApi(client);
let last = 0;

async function main() {
  const fields: string[] = JSON.parse(readFileSync("data/fields.json", "utf8"));
  const runs = await read("runs", RunsResponse, () => api.runs());
  const week = runs.runs.find((r) => r.status === "completed" && (r.scope ?? "national") === "national")?.week_start;
  if (!week) throw new Error("no completed national run");
  const previous: AtlasData | null = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
  if (previous?.week === week && !offline && !process.argv.includes("--force")) return console.log(`atlas already holds the week of ${week}`);

  const dir = `graphs-${week}`;
  const categories = await read(`${dir}/_categories`, CategoriesResponse, () => api.categories());
  const models = await read(`${dir}/_models`, ModelsResponse, () => api.models());
  const known = new Set(categories.categories.map((c) => c.key));
  const graphs: CategoryGraphResponse[] = [];
  for (const f of fields) {
    if (!known.has(f)) {
      console.warn(`skipped ${f}: no longer a GenRank category`);
      continue;
    }
    graphs.push(await read(`${dir}/${f}`, CategoryGraphResponse, () => api.fieldNetwork(f)));
    if (graphs.length % 25 === 0) console.log(`${graphs.length}/${fields.length}`);
  }
  const atlas = buildAtlas({ week, categories, models, graphs, previous });
  writeFileSync(OUT, JSON.stringify(atlas));
  console.log(`week ${week}: ${Object.keys(atlas.fields).length} fields, ${Object.keys(atlas.things).length} things in two or more fields, ${atlas.fresh.length} new crossings, ${client.usage.calls} calls`);
}

async function read<T>(name: string, schema: { parse: (v: unknown) => T }, fetcher: () => Promise<T>): Promise<T> {
  const file = join(CACHE, `${name}.json`);
  // /runs decides which week to read, so it is only taken from the cache when offline.
  if (existsSync(file) && (offline || name !== "runs")) return schema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (offline) throw new Error(`${file} is missing`);
  await new Promise((r) => setTimeout(r, Math.max(0, last + GAP_MS - Date.now())));
  last = Date.now();
  const value = await fetcher();
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
