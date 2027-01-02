import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";

test("privacy requests stay private and cannot be completed before identity verification", async ({ page }) => {
  const suffix = `${test.info().project.name}-${test.info().retry}-${Date.now()}`;
  const details = `Please review the retained information associated with my request. ${suffix}`;
  await page.goto("/privacy-requests");
  const crossOrigin = await page.request.post("/api/privacy-requests", { headers: { origin: "https://attacker.invalid" }, data: { name: "Synthetic", email: "reader@example.invalid", kind: "ACCESS", details } });
  expect(crossOrigin.status()).toBe(403);
  await page.getByLabel("Your name").fill("Synthetic reader");
  await page.getByLabel("Email address").fill("reader@example.invalid");
  await page.getByLabel("Request type").selectOption("ACCESS");
  await page.getByLabel("What should we review?").fill(details);
  await page.getByRole("button", { name: "Submit privacy request" }).click();
  await expect(page.getByRole("status")).toContainText("submitted for private review");
  const duplicateStatus = await page.evaluate(async (requestDetails) => {
    const response = await fetch("/api/privacy-requests", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ name: "Synthetic reader", email: "reader@example.invalid", kind: "ACCESS", details: requestDetails }) });
    return response.status;
  }, details);
  expect(duplicateStatus).toBe(429);

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/privacy-requests?status=RECEIVED");
  const request = page.locator(".comment-moderation-item").filter({ hasText: details });
  await expect(request).toBeVisible();
  await expect(request).toContainText("reader@example.invalid");
  await expect(request.getByRole("button", { name: "Mark completed" })).toHaveCount(0);
  await request.getByRole("button", { name: "Begin identity check" }).click();
  await expect(page).toHaveURL(/status=IDENTITY_CHECK&updated=1/);
  const checking = page.locator(".comment-moderation-item").filter({ hasText: details });
  await checking.getByRole("button", { name: "Mark identity verified" }).click();
  await expect(page).toHaveURL(/status=IDENTITY_VERIFIED&updated=1/);
  const verified = page.locator(".comment-moderation-item").filter({ hasText: details });
  await verified.getByRole("button", { name: "Mark completed" }).click();
  await expect(page).toHaveURL(/status=COMPLETED&updated=1/);
  await expect(page.locator(".comment-moderation-item").filter({ hasText: details })).toContainText("completed");
});
