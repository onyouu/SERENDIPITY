import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const q = encodeURIComponent("혼자 공부하는 학생들을 위한 서비스를 만들고 싶어");

for (const [name, url] of [
  ["landing", "/"],
  ["about", "/about"],
  ["notes", "/notes"],
] as const) {
  test(`no WCAG A/AA violations: ${name}`, async ({ page }) => {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test("no WCAG A/AA violations: explore and idea card", async ({ page }) => {
  await page.goto("/explore?q=" + q);
  const spark = page.getByRole("button", { name: "이 연결로 아이디어 만들기" }).first();
  await expect(spark).toBeVisible({ timeout: 20_000 });
  let r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await spark.click();
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 20_000 });
  r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});
