import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const station = (name: string) => `/station/${encodeURIComponent(name)}`;
for (const url of ["/", "/area/services", "/area/content", "/line/products-food-coffee", station("넷플릭스"), `/path/${encodeURIComponent("템플스테이")}/${encodeURIComponent("스타벅스")}`, "/about", "/nowhere"]) {
  test(`no WCAG A/AA violations: ${decodeURIComponent(url)}`, async ({ page }) => {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].html} ${v.nodes[0].failureSummary}`)).toEqual([]);
  });
}
