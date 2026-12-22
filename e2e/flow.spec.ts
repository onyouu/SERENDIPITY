import { expect, test, type Page } from "@playwright/test";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The rank history answers 503 without a key; the page is built to go on without it.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/api/history") && errors.push(m.text()));
  return errors;
}
const station = (name: string) => `/station/${encodeURIComponent(name)}`;
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const map = (page: Page) => page.getByRole("group", { name: /노선도$/ });
const zoomOf = async (page: Page) => Number((await map(page).locator("> g").getAttribute("transform"))!.match(/scale\(([\d.]+)/)![1]);

test("the first screen is the map: twelve lines, transfers, one discovery, no ranks", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(map(page).getByRole("link", { name: /노선으로 들어가기/ })).toHaveCount(12);
  expect(await map(page).getByRole("link", { name: /환승역/ }).count()).toBeGreaterThan(18);
  await expect(page.getByRole("region", { name: "오늘의 발견" })).toBeVisible();
  expect(await page.locator("body").innerText()).not.toMatch(/\d+(위|건)(?!\S*주)/);
  await expect(page.getByRole("complementary")).toContainText(/GenRank\.com \(\d{4}-\d{2}-\d{2} 주\)/);
  expect(errors).toEqual([]);
});

test("explore without typing: area, field, station, a neighbour, and back again", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await map(page).getByRole("link", { name: "제품 노선으로 들어가기", exact: true }).click();
  await expect(title(page)).toHaveText("제품");
  await expect(page).toHaveURL("/area/products");
  await page.goto("/area/events");
  await map(page).getByRole("link", { name: "라이프 이벤트 및 경험 노선으로 들어가기" }).focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("라이프 이벤트 및 경험");
  const stop = map(page).getByRole("link", { name: /환승역/ }).first();
  const name = (await stop.getAttribute("aria-label"))!.split(",")[0];
  await stop.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText(name);
  await expect(page.getByRole("heading", { name: "가 본 역" })).toBeVisible();
  await page.getByRole("complementary").locator("a[href^='/station/']").first().click();
  await expect(title(page)).not.toHaveText(name);
  await page.goBack();
  await expect(title(page)).toHaveText(name);
  await page.getByRole("navigation", { name: "지금 있는 곳" }).getByRole("link", { name: "전체 지도" }).click();
  await expect(title(page)).toHaveText("AI가 이어 놓은 세계");
  expect(errors).toEqual([]);
});

test("the discovery of the day opens as a way on the map", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "이 길을 지도에서 보기" }).click();
  await expect(page).toHaveURL(/\/path\//);
  await expect(page.getByRole("complementary").getByRole("listitem").first()).toBeVisible();
  expect(await map(page).getByRole("link", { name: /노선으로 들어가기/ }).count()).toBeGreaterThanOrEqual(3);
});

test("a way can be handed on, and followed further", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "phones open their own share sheet");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("link", { name: "이 길을 지도에서 보기" }).click();
  await expect(page).toHaveURL(/\/path\//);
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined, configurable: true }));
  await page.getByRole("button", { name: "공유하기" }).click();
  await expect(page.getByText("주소를 복사했습니다.")).toBeVisible();
  expect(decodeURI(await page.evaluate(() => navigator.clipboard.readText()))).toBe(decodeURI(page.url()));
  // A new place is read from its name, however far down the last one was.
  await page.getByRole("complementary").evaluate((el) => el.scrollTo(0, 9999));
  await page.getByRole("navigation", { name: "지금 있는 곳" }).getByRole("link", { name: "전체 지도" }).click();
  await expect(title(page)).toHaveText("AI가 이어 놓은 세계");
  await expect.poll(() => page.getByRole("complementary").evaluate((el) => el.scrollTop)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/path\//);
  const picture = await page.request.get((await page.getByRole("link", { name: "그림으로 저장" }).getAttribute("href"))!);
  expect(picture.headers()["content-type"]).toBe("image/png");
  await page.getByRole("button", { name: "마지막 역에서 더 이어 가기" }).click();
  await expect(page.getByRole("combobox", { name: "이어 볼 이름" })).toBeFocused();
});

test("ranks appear only when the basis is opened, with links to GenRank.com", async ({ page }) => {
  await page.goto(station("템플스테이"));
  await expect(page.getByText(/답변 \d+건/).first()).toBeHidden();
  await page.getByText("GenRank 측정값 보기").click();
  await expect(page.getByText(/\d+위, 답변 \d+건/).first()).toBeVisible();
  await expect(page.getByRole("complementary").locator("details a").first()).toHaveAttribute("href", /^https:\/\/www\.genrank\.com\/ko-kr\/c\//);
});

test("buttons zoom, dragging pans without choosing anything", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".map-svg > g[transform]")).toBeVisible();
  const before = await zoomOf(page);
  await page.getByRole("button", { name: "확대" }).click();
  expect(await zoomOf(page)).toBeGreaterThan(before);
  await page.getByRole("button", { name: "축소" }).click();
  expect(await zoomOf(page)).toBeCloseTo(before, 3);
  const box = (await page.locator(".map-frame").boundingBox())!;
  const moved = await map(page).locator("> g").getAttribute("transform");
  // Start on a station: a drag that begins there is still a drag.
  const dot = (await map(page).getByRole("link", { name: /^Samsung Notes/ }).or(map(page).getByRole("link", { name: /환승역/ })).first().boundingBox())!;
  const [x, y] = [Math.max(box.x + 5, dot.x + dot.width / 2), dot.y + dot.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 5 });
  await page.mouse.up();
  expect(await map(page).locator("> g").getAttribute("transform")).not.toBe(moved);
  await expect(page).toHaveURL("/");
});

test("scrolling into a line opens it, scrolling out goes up a level", async ({ page, isMobile }) => {
  test.skip(isMobile, "a wheel is a desktop gesture");
  await page.goto("/");
  await expect(page.locator(".map-svg > g[transform]")).toBeVisible();
  const plate = (await map(page).getByRole("link", { name: "콘텐츠 및 미디어 노선으로 들어가기" }).boundingBox())!;
  await page.mouse.move(plate.x + plate.width / 2, plate.y + plate.height + 40);
  for (let i = 0; i < 30 && page.url().endsWith("/"); i++) {
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(40);
  }
  await expect(page).toHaveURL("/area/content");
  await page.waitForTimeout(900);
  for (let i = 0; i < 20 && !page.url().endsWith("/"); i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(40);
  }
  await expect(page).toHaveURL("/");
});

test("search is an aid: Enter goes there, and a miss offers what is close", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "이름이나 분야 찾기" });
  await box.fill("템플스테이");
  await box.press("Enter");
  await expect(title(page)).toHaveText("템플스테이");
  await box.fill("템플스태이");
  await expect(page.getByText("비슷한 곳입니다")).toBeVisible();
  await page.getByRole("option", { name: /^템플스테이 라이프/ }).click();
  await expect(title(page)).toHaveText("템플스테이");
  await box.fill("zzqx qqqv");
  await expect(page.getByText("이번 주 지도에 없는 이름입니다")).toBeVisible();
});

test("two names can be joined from a station", async ({ page }) => {
  await page.goto(station("템플스테이"));
  await page.getByRole("button", { name: "다른 이름과 이어 보기" }).click();
  const box = page.getByRole("combobox", { name: "이어 볼 이름" });
  await box.fill("스타벅스");
  await page.getByRole("option", { name: /^스타벅스/ }).first().click();
  await expect(title(page)).toHaveText("템플스테이와 스타벅스");
  await expect(page.getByText(/갈아타면 만납니다/)).toBeVisible();
});

test("nothing is wider than the screen, and old addresses lead to the map", async ({ page }) => {
  for (const url of ["/", "/area/services", "/line/products-food-coffee", station("넷플릭스"), "/about"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0);
  }
  await page.goto("/route?from=x");
  await expect(title(page)).toHaveText("AI가 이어 놓은 세계");
});

test("the map can be read and followed without scripts", async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage();
  await page.goto("/");
  await page.getByRole("link", { name: "장소 및 위치 노선으로 들어가기" }).click();
  await expect(page).toHaveURL("/area/places");
  await expect(title(page)).toHaveText("장소 및 위치");
});

test("a line opens by keyboard with stations of its own, or says plainly that they cannot be loaded", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/area/software-security");
  await map(page).getByRole("link", { name: "VPN 서비스 노선으로 들어가기" }).focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("VPN 서비스");
  // A week that ran out of quota leaves lines unread, and the tests have no key to read them with.
  const elsewhere = page.getByRole("link", { name: "GenRank.com에서 이 분야 보기" });
  await expect(map(page).getByRole("link").or(elsewhere).first()).toBeVisible();
  if (await elsewhere.count()) await expect(elsewhere).toHaveAttribute("href", /\/c\/software-security-vpn$/);
  await expect(page.getByRole("complementary").locator("footer")).toContainText("GenRank.com");
  expect(errors).toEqual([]);
});
