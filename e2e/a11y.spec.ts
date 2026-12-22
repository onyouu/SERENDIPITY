import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const from = `/route?from=${encodeURIComponent("등산")}`;
const nothing = `/route?from=${encodeURIComponent("zzqx qqqv")}`;

async function audit(page: import("@playwright/test").Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
}

for (const url of ["/", from, nothing, "/lines", "/line/products-food-coffee", "/log", "/about", "/nowhere"]) {
  test(`no WCAG A/AA violations: ${decodeURIComponent(url)}`, async ({ page }) => {
    await page.goto(url);
    await audit(page);
  });
}

test("no WCAG A/AA violations: trip and station", async ({ page }) => {
  await page.goto(from);
  await page.getByRole("link", { name: "하나 골라 날짜 정하기" }).click();
  await expect(page.getByRole("button", { name: "이걸로 정하기" })).toBeVisible();
  await audit(page);
  await page.goto("/");
  await page.getByRole("region", { name: "이게 왜 여기에도 있지?" }).locator("a[href^='/station/']").first().click();
  await expect(page).toHaveURL(/\/station\//);
  await audit(page);
});
