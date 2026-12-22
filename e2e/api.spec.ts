import { expect, test } from "@playwright/test";

test.describe("server", () => {
  test.skip(({ isMobile }) => isMobile, "server checks run once");

  test("rank history only answers for things on the map", async ({ request }) => {
    for (const id of ["", "nope", "__proto__", "../../categories"]) {
      expect((await request.get(`/api/history?thing=${encodeURIComponent(id)}`)).status(), id).toBe(404);
    }
  });

  test("pages and scripts never contain an API key", async ({ page }) => {
    const bodies: Promise<string>[] = [];
    page.on("response", (res) => {
      if (/javascript|html|json|css|x-component/.test(res.headers()["content-type"] ?? "")) bodies.push(res.text().catch(() => ""));
    });
    await page.goto(`/route?from=${encodeURIComponent("커피")}`);
    await page.getByRole("link", { name: "이 노선으로 약속 잡기" }).click();
    await expect(page.getByRole("button", { name: "이걸로 정하기" })).toBeVisible();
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
    for (const url of ["/og", "/og?line=products-food-coffee", "/og?p=broken"]) {
      const r = await request.get(url);
      expect(r.headers()["content-type"], url).toBe("image/png");
    }
  });
});
