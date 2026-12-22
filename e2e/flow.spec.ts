import { expect, test, type Page } from "@playwright/test";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The rank history answers 503 without a key; the page is built to go on without it.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/api/history") && errors.push(m.text()));
  return errors;
}

const route = (from: string, more = "") => `/route?from=${encodeURIComponent(from)}${more}`;

test("the first screen shows a whole route, its week and its source", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("낯선 곳에서 내리세요");
  const daily = page.getByRole("region", { name: "오늘의 노선" });
  await expect(daily.getByText("에서 환승").first()).toBeVisible();
  await expect(daily.getByRole("link", { name: /GenRank에서 보기/ }).first()).toHaveAttribute("href", /^https:\/\/www\.genrank\.com\/ko-kr\/e\//);
  await expect(page.getByRole("contentinfo")).toContainText(/출처: GenRank\.com \(\d{4}-\d{2}-\d{2} 주 측정\)/);
  expect(errors).toEqual([]);
});

test("type, Enter, pick one thing, pick a day, and find it in the log", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await page.getByLabel("출발", { exact: true }).fill("등산");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/route\?from=/);
  await page.getByRole("link", { name: "이 노선으로 약속 잡기" }).click();
  await expect(page).toHaveURL(/\/trip\?p=/);

  await page.getByRole("button", { name: "이걸로 정하기" }).click();
  await expect(page.getByText("언제 할지 골라 주세요.")).toBeVisible();
  await page.getByText("내일", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "캘린더에 넣기" }).click();
  expect((await download).suggestedFilename()).toBe("serendipity.ics");
  await page.getByRole("button", { name: "이걸로 정하기" }).click();
  await page.getByRole("link", { name: "기록 보기" }).click();

  await page.getByRole("checkbox").check();
  await expect(page.getByText("해 본 것 1개")).toBeVisible();
  await page.getByRole("link", { name: "내린 곳에서 이어 타기" }).click();
  await expect(page.getByRole("link", { name: "이 노선으로 약속 잡기" })).toBeVisible();
  await page.goto("/log");
  await expect(page.getByRole("checkbox")).toBeChecked();
  await page.getByRole("button", { name: "지우기" }).click();
  await expect(page.getByText("아직 기록이 없습니다.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the number of changes changes where you end up", async ({ page }) => {
  const first = page.locator("#first");
  await page.goto(route("커피", "&n=1"));
  await expect(first).toHaveText("환승 1번");
  await page.goto(route("커피", "&n=3"));
  await expect(first).toHaveText(/환승 [23]번/);
});

test("asking for another route gives other destinations", async ({ page }) => {
  await page.goto(route("커피"));
  const before = await page.locator("a[href^='/trip?p=']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  await page.getByRole("link", { name: "다른 노선 보기" }).click();
  await expect(page).toHaveURL(/skip=/);
  const after = await page.locator("a[href^='/trip?p=']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  expect(after.length).toBeGreaterThan(0);
  expect(after.filter((x) => before.includes(x))).toEqual([]);
});

test("two chosen ends are joined", async ({ page }) => {
  await page.goto(route("보드게임", `&to=${encodeURIComponent("커피")}`));
  await expect(page.locator("#first")).toContainText("커피로 가는 길");
});

test("a name that is not there says so and offers a way on", async ({ page }) => {
  await page.goto(route("zzqx qqqv"));
  // With a key GenRank is asked first; if it cannot answer, the page says that instead.
  await expect(page.locator("main [role=alert]")).toContainText(/찾지 못했습니다|찾아보지 못했습니다/);
  await page.locator("main [role=alert] li a").first().click();
  await expect(page.getByRole("link", { name: "이 노선으로 약속 잡기" })).toBeVisible();
});

test("a made-up crossing is refused", async ({ page }) => {
  await page.goto("/trip?p=category:products-food-coffee~entity:not-a-thing~category:content-webtoons");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("지금은 다니지 않는 노선입니다");
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("a field and a thing each have a page of their own", async ({ page }) => {
  await page.goto("/lines");
  await page.getByRole("main").getByRole("link", { name: /^커피(?!머신)/ }).click();
  await expect(page).toHaveURL(/\/line\/products-food-coffee$/);
  await expect(page.getByRole("link", { name: /GenRank 전체 순위/ })).toHaveAttribute("href", "https://www.genrank.com/ko-kr/c/products-food-coffee");
  await expect(page).toHaveTitle(/커피/);
  await page.locator("main a[href^='/station/']").first().click();
  await expect(page).toHaveURL(/\/station\//);
  await expect(page.locator("main")).toContainText("환승역입니다");
});

test("unknown pages answer 404 with a way home, old addresses move", async ({ page }) => {
  for (const url of ["/nowhere", "/line/nowhere", "/station/nowhere"]) {
    const r = await page.goto(url);
    expect(r?.status(), url).toBe(404);
    await expect(page.getByRole("link", { name: "처음 화면으로" })).toBeVisible();
  }
  await page.goto("/explore?q=x");
  await expect(page.locator("#from")).toBeVisible();
});

test("nothing is wider than the screen", async ({ page }) => {
  for (const url of ["/", route("등산"), "/lines", "/line/products-food-coffee", "/log", "/about"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), url).toBeLessThanOrEqual(0);
  }
});

test("the search works without scripts", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await page.locator("#from").fill("웹툰");
  await page.getByRole("button", { name: "노선 찾기" }).click();
  await expect(page.getByRole("link", { name: "이 노선으로 약속 잡기" })).toBeVisible();
  await context.close();
});
