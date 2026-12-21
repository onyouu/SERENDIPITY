import { expect, test, type Page } from "@playwright/test";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test("landing explains the product and names the source", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("one connection away");
  await expect(page.getByText("출처:").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "GenRank.com" }).first()).toHaveAttribute("href", "https://www.genrank.com");
  expect(errors).toEqual([]);
});

test("keyboard: type a seed and press Enter to start exploring", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("관심사나 고민").fill("음악과 인공지능을 결합하고 싶어");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/explore\?q=/);
  await expect(page.getByRole("heading", { name: /발견한 연결/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "이 연결로 아이디어 만들기" }).first()).toBeVisible({ timeout: 20_000 });
});

test("explore → change dial → spark an idea card → open the shared link", async ({ page, context }) => {
  const errors = watchErrors(page);
  await page.goto("/explore?q=" + encodeURIComponent("혼자 공부하는 학생들을 위한 서비스를 만들고 싶어"));
  const sparkButtons = page.getByRole("button", { name: "이 연결로 아이디어 만들기" });
  await expect(sparkButtons.first()).toBeVisible({ timeout: 20_000 });
  const before = await page.locator("aside ol > li .serif").allTextContents();

  const wandered = page.waitForResponse((r) => r.url().includes("/api/wander") && r.url().includes("w=1"));
  await page.getByRole("radio", { name: "예상 밖의 연결" }).click();
  await expect(page.getByRole("radio", { name: "예상 밖의 연결" })).toHaveAttribute("aria-checked", "true");
  expect((await wandered).ok()).toBe(true);
  await expect(page.getByText(/바로 전 결과와 비교: 새로 나타난 분야/)).toBeVisible();
  await expect(sparkButtons.first()).toBeEnabled({ timeout: 20_000 });
  const after = await page.locator("aside ol > li .serif").allTextContents();
  expect(after.join()).not.toEqual(before.join());

  await sparkButtons.first().click();
  const dialog = page.getByRole("dialog", { name: "아이디어 카드" });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByText("관측된 사실")).toBeVisible();
  await expect(dialog.getByText("창의적 해석")).toBeVisible();
  await expect(dialog.getByText("출처: GenRank.com")).toBeVisible();

  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await dialog.getByRole("button", { name: "노트에 저장" }).click();
  await expect(dialog.getByText("별자리 노트에 저장했습니다.")).toBeVisible();
  const href = await page.evaluate(() => {
    const notes = JSON.parse(localStorage.getItem("serendipity.notes.v1") ?? "[]");
    return notes[0]?.url as string;
  });
  expect(href).toContain("/idea?p=");
  await page.goto(new URL(href).pathname + new URL(href).search);
  await expect(page.getByText("관측된 사실")).toBeVisible();
  await page.goto("/notes");
  await expect(page.locator("main li").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("bridge two distant fields", async ({ page }) => {
  await page.goto("/explore?s=concepts-learning&q=" + encodeURIComponent("혼자 공부하는 학생들을 위한 서비스를 만들고 싶어"));
  await expect(page.getByRole("button", { name: "이 연결로 아이디어 만들기" }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("이어 볼 분야").fill("진화");
  await page.getByRole("button", { name: "잇기", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 다리로 아이디어 만들기" }).first()).toBeVisible({ timeout: 25_000 });
});

test("a bridge that cannot be found says so instead of inventing one", async ({ page }) => {
  await page.goto("/explore?s=services-study-cafe&q=" + encodeURIComponent("스터디카페"));
  await expect(page.getByRole("button", { name: "이 연결로 아이디어 만들기" }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("이어 볼 분야").fill("진화");
  await page.getByRole("button", { name: "잇기", exact: true }).click();
  await expect(page.getByText("관측된 관계만으로는 두 분야가 이어지지 않았습니다.")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole("button", { name: "이 다리로 아이디어 만들기" })).toHaveCount(0);
});

test("expand a node from the inspector", async ({ page }) => {
  await page.goto("/explore?q=" + encodeURIComponent("새로운 형태의 여행 서비스를 만들고 싶어"));
  await expect(page.getByRole("button", { name: "주변 펼치기" })).toBeVisible({ timeout: 20_000 });
  const count = await page.locator("[data-node]").count();
  await page.getByRole("button", { name: "주변 펼치기" }).click();
  await expect.poll(async () => page.locator("[data-node]").count(), { timeout: 15_000 }).toBeGreaterThan(count);
});

test("an input that matches nothing gets a way forward", async ({ page }) => {
  await page.goto("/explore?q=" + encodeURIComponent("zzqx qqqv"));
  await expect(page.locator("aside [role=alert]")).toContainText("다시 적어 보세요", { timeout: 20_000 });
});

test("no horizontal overflow", async ({ page }) => {
  await page.goto("/explore?q=" + encodeURIComponent("도서관에서 새로운 경험을 만들고 싶어"));
  await expect(page.getByRole("button", { name: "이 연결로 아이디어 만들기" }).first()).toBeVisible({ timeout: 20_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("unknown page shows a way home", async ({ page }) => {
  const r = await page.goto("/nowhere");
  expect(r?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "처음 화면으로" })).toBeVisible();
});

test("a too-short seed explains what to do instead of doing nothing", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("관심사나 고민").fill("a");
  await page.keyboard.press("Enter");
  await expect(page.getByText("두 글자 이상 적어 주세요.")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
