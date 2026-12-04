import { test, expect, type Page } from "@playwright/test";

/**
 * WadiTech Studio v1 acceptance flow (demo sign-in, local file store, local render worker):
 * Arabic request → campaign → render → editor submits → reviewer approves exact version →
 * owner downloads the pack. Also checks role separation and RTL/LTR on phone + desktop.
 */
const REQUEST = "جهّز حملة لمدة أسبوعين لبرنامج WadiTech Future Makers. اعمل خطة، وثلاثة منشورات، وكاروسيل، وريل، ونسختين إعلانيتين. جهّز كل شيء للمراجعة.";

async function signIn(page: Page, role: "owner" | "admin" | "editor" | "reviewer" | "viewer", locale = "ar") {
  await page.context().clearCookies();
  await page.goto(`/${locale}/studio/login`);
  await page.getByTestId(`demo-${role}`).click();
  await expect(page.getByTestId("studio-role")).toBeVisible();
}

test.describe.configure({ mode: "serial" });
let campaignUrl = "";
let postUrl = "";

test("owner creates a campaign from the Arabic request", async ({ page }) => {
  await signIn(page, "owner");
  await page.goto("/ar/studio/new");
  await page.locator("#request").fill(REQUEST);
  await page.getByRole("button", { name: "إنشاء الحملة" }).click();
  await page.waitForURL(/\/ar\/studio\/campaigns\/cmp_/);
  campaignUrl = new URL(page.url()).pathname;
  await expect(page.getByTestId("parsed-summary")).toContainText("14");
  await expect(page.getByTestId("deliverable-row")).toHaveCount(7);
  await expect(page.getByTestId("download-pack")).toHaveCount(0); // nothing approved yet
  postUrl = (await page.getByTestId("deliverable-row").first().locator("a").first().getAttribute("href"))!;
});

test("editor renders the post design and submits it; editor cannot approve", async ({ page }) => {
  await signIn(page, "editor");
  await page.goto(postUrl);
  await page.getByRole("button", { name: "تصدير التصاميم" }).first().click();
  await expect(page.getByTestId("outputs").locator("img")).toHaveCount(2, { timeout: 60_000 }); // AR + EN 1080×1350
  await expect(page.getByTestId("version-number")).toContainText("2");
  await page.getByRole("button", { name: "إرسال للمراجعة" }).click();
  await expect(page.locator('[data-status="in_review"]').first()).toBeVisible();
  await expect(page.getByRole("button", { name: "اعتماد هذه النسخة" })).toHaveCount(0);
});

test("reviewer approves the exact version but cannot publish or download", async ({ page }) => {
  await signIn(page, "reviewer");
  await page.goto(postUrl);
  await expect(page.getByRole("button", { name: "تعديل النص" })).toHaveCount(0);
  await page.getByRole("button", { name: "اعتماد هذه النسخة" }).click();
  await expect(page.getByTestId("approval")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "جدولة للنشر اليدوي" })).toHaveCount(0);
  const r = await page.request.get(`/api/studio/campaigns/${campaignUrl.split("/").pop()}/pack`);
  expect(r.status()).toBe(403);
});

test("owner downloads the publishing pack with only the approved item", async ({ page }) => {
  await signIn(page, "owner");
  await page.goto(campaignUrl);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-pack").click()]);
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const r = await page.request.get(`/api/studio/campaigns/${campaignUrl.split("/").pop()}/pack`);
  expect(r.status()).toBe(200);
  expect(r.headers()["x-pack-included"]).toBe("1");
  expect(r.headers()["x-pack-excluded"]).toBe("6");
});

test("viewer is read-only; signed file links expire", async ({ page }) => {
  await signIn(page, "viewer", "en");
  await page.goto("/en/studio/new");
  await expect(page.locator("#request")).toHaveCount(0);
  const r = await page.request.get("/api/studio/files/ast-logo?exp=1&sig=x");
  expect(r.status()).toBe(403);
  const anon = await page.context().browser()!.newContext();
  const ap = await anon.newPage();
  await ap.goto(new URL("/en/studio", page.url()).toString());
  await expect(ap).toHaveURL(/\/en\/studio\/login/);
  await anon.close();
});

for (const [locale, dir] of [["ar", "rtl"], ["en", "ltr"]] as const) {
  for (const width of [390, 1440]) {
    test(`${locale} ${width}px: direction and no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await signIn(page, "owner", locale);
      for (const path of ["", campaignUrl.replace(/^\/ar/, ""), postUrl.replace(/^\/ar/, "")]) {
        const url = path.startsWith("/studio") ? `/${locale}${path}` : `/${locale}/studio${path}`;
        await page.goto(url);
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(dir);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, url).toBeLessThanOrEqual(1);
      }
    });
  }
}
