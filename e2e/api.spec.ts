import { expect, test } from "@playwright/test";

test.describe("API hardening", () => {
  test.skip(({ isMobile }) => isMobile, "API checks run once");

  test("rejects malformed parameters", async ({ request }) => {
    expect((await request.get("/api/wander?seeds=../../etc&w=2")).status()).toBe(400);
    expect((await request.get("/api/seed?q=a")).status()).toBe(400);
    expect((await request.get("/api/expand?node=javascript:alert(1)")).status()).toBe(400);
    expect((await request.post("/api/spark", { data: { path: ["x"] } })).status()).toBe(400);
  });

  test("refuses a fabricated relation in an idea card", async ({ request }) => {
    const r = await request.post("/api/spark", { data: { path: ["category:concepts-learning", "entity:smp_fake1", "entity:smp_fake2", "category:orgs-communities"] } });
    expect([404, 422]).toContain(r.status());
  });

  test("status exposes no secrets", async ({ request }) => {
    const r = await request.get("/api/status");
    expect(r.ok()).toBe(true);
    const text = await r.text();
    expect(text).not.toMatch(/grk_|authorization|bearer/i);
  });

  test("pages and scripts never contain an API key", async ({ page }) => {
    const bodies: string[] = [];
    page.on("response", async (res) => {
      const ct = res.headers()["content-type"] ?? "";
      if (/javascript|html|json|css/.test(ct)) bodies.push(await res.text().catch(() => ""));
    });
    await page.goto("/explore?q=" + encodeURIComponent("음악"));
    await expect(page.getByRole("heading", { name: /발견한 연결/ })).toBeVisible();
    await page.waitForTimeout(3000);
    for (const b of bodies) {
      expect(b).not.toMatch(/grk_[A-Za-z0-9]/);
      expect(b).not.toContain("GENRANK_API_KEY");
    }
  });

  test("security headers are set", async ({ request }) => {
    const r = await request.get("/");
    expect(r.headers()["x-content-type-options"]).toBe("nosniff");
    expect(r.headers()["x-frame-options"]).toBe("DENY");
  });
});
