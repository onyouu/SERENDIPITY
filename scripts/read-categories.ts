/**
 * Reads the category tree of GenRank.com, copied by hand from its sidebar ("카테고리 구조"), into
 * data/categories.json. These are the lines of the map. Run again only when the categories change.
 *   npx tsx scripts/read-categories.ts copied.html
 */
import { readFileSync, writeFileSync } from "node:fs";

const html = readFileSync(process.argv[2], "utf8");
const plain = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

const tree: Array<{ key: string; name_ko: string; level: number; parent_key: string | null; questions: number }> = [];
const above: string[] = []; // the last category seen at each depth
let depth = 0;
for (const m of html.matchAll(/<ul|<\/ul>|href="\/ko-kr\/c\/([^"]+)"><span[^>]*>([^<]*)<\/span><span[^>]*title="질문 ([\d,]+)"/g)) {
  if (m[0] === "<ul") depth++;
  else if (m[0] === "</ul>") depth--;
  else {
    const key = decodeURIComponent(m[1]);
    above[depth] = key;
    tree.push({ key, name_ko: plain(m[2]), level: depth, parent_key: depth > 1 ? above[depth - 1] : null, questions: Number(m[3].replace(/,/g, "")) });
  }
}
if (tree.length < 100) throw new Error(`only ${tree.length} categories found; was the whole sidebar copied?`);
writeFileSync("data/categories.json", `[\n${tree.map((c) => `  ${JSON.stringify(c)}`).join(",\n")}\n]\n`);
console.log(`${tree.length} categories, ${tree.filter((c) => c.level === 1).length} areas`);
