import { expect, test } from "@playwright/test";

test.describe("server", () => {
  test.skip(({ isMobile }) => isMobile, "server checks run once");

  test("rank history only answers for things on the map", async ({ request }) => {
    for (const id of ["", "nope", "__proto__", "../../categories"]) {
      expect((await request.get(`/api/history?thing=${encodeURIComponent(id)}`)).status(), id).toBe(404);
    }
  });

  test("a view holds only what its zoom level shows", async ({ request }) => {
    const world = await request.get("/api/map?at=/");
    expect((await world.body()).length).toBeLessThan(40_000);
    for (const at of ["/nope", "/line/nope", "/line/__proto__", "/line/software-security-vpn/nope", "/station/__proto__", "/area/__proto__", "/station/%25E0", ""]) {
      const r = await request.get(`/api/map?at=${at}`);
      expect(r.status(), at).toBe(at ? 404 : 200);
    }
  });

  test("pages and scripts never contain an API key", async ({ page }) => {
    const bodies: Promise<string>[] = [];
    page.on("response", (res) => {
      if (/javascript|html|json|css|x-component/.test(res.headers()["content-type"] ?? "")) bodies.push(res.text().catch(() => ""));
    });
    await page.goto("/");
    await page.getByRole("link", { name: "제품 노선으로 들어가기", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("제품");
    await page.waitForLoadState("networkidle");
    const secret = process.env.GENRANK_API_KEY;
    expect(bodies.length).toBeGreaterThan(3);
    for (const b of await Promise.all(bodies)) {
      expect(/grk_[A-Za-z0-9]/.test(b) || b.includes("GENRANK_API_KEY") || (!!secret && b.includes(secret))).toBe(false);
    }
  });

  test("security headers are set", async ({ request }) => {
    const r = await request.get("/");
    expect(r.headers()["x-content-type-options"]).toBe("nosniff");
    expect(r.headers()["x-frame-options"]).toBe("DENY");
  });

  test("every line and station is in the sitemap, and share images render", async ({ request }) => {
    const map = await (await request.get("/sitemap.xml")).text();
    expect(map).toContain("/line/products-food-coffee");
    expect(map.match(/\/station\//g)!.length).toBeGreaterThan(300);
    for (const url of ["/og", "/og?at=/line/products-food-coffee", "/og?at=/station/%25E0"]) {
      const r = await request.get(url);
      expect(r.headers()["content-type"], url).toBe("image/png");
    }
  });
});
