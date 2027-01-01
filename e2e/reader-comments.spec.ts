import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";

test("reader comments require review and an administrator can approve one", async ({ page }) => {
  const suffix = `${test.info().project.name}-${test.info().retry}-${Date.now()}`;
  const name = `Reader ${suffix}`;
  const body = `A moderated reader comment ${suffix}`;
  await page.goto("/poems/test-poem-synthetic");
  const declineAnalytics = page.getByRole("button", { name: "Decline" });
  if (await declineAnalytics.isVisible().catch(() => false)) await declineAnalytics.click();
  const crossOrigin = await page.request.post("/api/poems/test-poem-synthetic/comments", { headers: { origin: "https://attacker.invalid" }, data: { name, body } });
  expect(crossOrigin.status()).toBe(403);
  await page.getByLabel("Display name").fill(name);
  await page.getByLabel("Comment").fill(body);
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.locator(".comment-success")).toContainText("waiting for review");
  await expect(page.locator(".poem-comment-list")).not.toContainText(body);

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  const archive = await page.request.get("/api/admin/exports/archive");
  expect(archive.status()).toBe(200);
  expect(archive.headers()["content-type"]).toContain("application/zip");
  expect(archive.headers()["cache-control"]).toContain("no-store");
  await page.goto("/admin/comments?status=PENDING");
  const item = page.locator(".comment-moderation-item").filter({ hasText: body });
  await expect(item).toBeVisible();
  await item.getByRole("button", { name: "Approve" }).click();
  await expect(page).toHaveURL(/updated=1/);
  await page.goto("/poems/test-poem-synthetic");
  await expect(page.locator(".poem-comment-list")).toContainText(body);
});
