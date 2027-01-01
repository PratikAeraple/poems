import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";

test("analytics stays off until explicit consent and stops after withdrawal", async ({ page }) => {
  const protectedResponse = await page.request.get("/api/admin/analytics/live");
  expect(protectedResponse.status()).toBe(401);
  const campaignWrite = await page.request.post("/api/admin/analytics/campaigns", { data: { name: "not allowed", source: "test", medium: "ci", campaign: "unauthenticated", targetPath: "/" } });
  expect(campaignWrite.status()).toBe(401);
  const retentionWrite = await page.request.post("/api/admin/analytics/settings", { data: { detailRetentionDays: 120 } });
  expect(retentionWrite.status()).toBe(401);
  const poemExport = await page.request.get("/api/admin/exports/poem?id=not-a-real-id&format=json");
  expect(poemExport.status()).toBe(401);
  const archiveExport = await page.request.get("/api/admin/exports/archive");
  expect(archiveExport.status()).toBe(401);
  const crossOriginLike = await page.request.post("/api/poems/test-poem-synthetic/like", { data: { liked: true }, headers: { origin: "https://attacker.invalid" } });
  expect(crossOriginLike.status()).toBe(403);
  const events: number[] = [];
  page.on("request", (request) => { if (request.url().endsWith("/api/analytics/events")) events.push(Date.now()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "A little privacy choice" })).toBeVisible();
  await page.waitForTimeout(1800);
  expect(events).toHaveLength(0);
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByRole("heading", { name: "A little privacy choice" })).toBeHidden();
  await page.waitForTimeout(1800);
  expect(events).toHaveLength(0);
  await page.goto("/privacy#analytics-preferences");
  await page.getByRole("button", { name: "Accept analytics" }).click();
  await expect.poll(() => events.length).toBeGreaterThan(0);
  const analyticsCookies = (await page.context().cookies()).filter((cookie) => cookie.name.startsWith("poems-analytics-"));
  expect(analyticsCookies.some((cookie) => cookie.name === "poems-analytics-choice")).toBe(true);
  expect(analyticsCookies.some((cookie) => cookie.name === "poems-analytics-visitor" && cookie.httpOnly)).toBe(true);
  const pageView = page.waitForResponse((response) => {
    const request = response.request();
    if (!request.url().endsWith("/api/analytics/events") || request.method() !== "POST") return false;
    try { return (JSON.parse(request.postData() ?? "{}") as { kind?: string }).kind === "pageview"; } catch { return false; }
  });
  await page.goto("/poems/test-poem-synthetic");
  expect((await pageView).status()).toBe(204);
  await page.evaluate(() => Object.defineProperty(navigator, "share", { configurable: true, value: async () => undefined }));
  const shareEvent = page.waitForResponse((response) => {
    const request = response.request();
    if (!request.url().endsWith("/api/analytics/events") || request.method() !== "POST") return false;
    try { return (JSON.parse(request.postData() ?? "{}") as { kind?: string }).kind === "share"; } catch { return false; }
  });
  await page.getByRole("button", { name: "Share this page" }).click();
  expect((await shareEvent).status()).toBe(204);
  const protection = page.waitForResponse((response) => {
    const request = response.request();
    if (!request.url().endsWith("/api/analytics/events") || request.method() !== "POST") return false;
    try { return (JSON.parse(request.postData() ?? "{}") as { kind?: string }).kind === "protection"; } catch { return false; }
  });
  await page.locator(".protected-writing").dispatchEvent("contextmenu");
  const protectionResponse = await protection;
  expect(protectionResponse.status()).toBe(204);
  expect(JSON.parse(protectionResponse.request().postData() ?? "{}")).toEqual({ kind: "protection", path: "/poems/test-poem-synthetic", protectionType: "context_menu" });
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".protected-writing")).toHaveCSS("display", "none");
  await expect(page.locator(".print-only")).toBeVisible();
  await expect(page.locator(".print-only")).toContainText("This literary work is protected by copyright.");
  await page.emulateMedia({ media: "screen" });
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin(?:\?.*)?$/);
  await page.goto("/admin/analytics/visitors");
  const visitorProfile = page.locator('a[href^="/admin/analytics/visitors/"]:visible').first();
  await expect(visitorProfile).toBeVisible();
  await visitorProfile.click();
  await expect(page.getByRole("heading", { name: "Session history and page timeline" })).toBeVisible();
  const sessionProfile = page.locator('a[href^="/admin/analytics/sessions/"]:visible').first();
  await expect(sessionProfile).toBeVisible();
  await sessionProfile.click();
  await expect(page.getByRole("heading", { name: "Internal page journey" })).toBeVisible();
  await page.goto("/poems/test-poem-synthetic#analytics-preferences");
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByRole("heading", { name: "A little privacy choice" })).toBeHidden();
  const countAfterWithdrawal = events.length;
  await page.goto("/poems/test-poem-synthetic");
  await page.waitForTimeout(1800);
  expect(events).toHaveLength(countAfterWithdrawal);
  expect((await page.context().cookies()).some((cookie) => cookie.name === "poems-analytics-visitor")).toBe(false);
});
