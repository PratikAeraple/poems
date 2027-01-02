import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";

test("administrator email notices are opt-in and stay disabled without protected SMTP", async ({ page }) => {
  const signedOut = await page.request.get("/api/admin/notification-preferences");
  expect(signedOut.status()).toBe(401);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/settings");
  const section = page.locator(".admin-email-preference");
  await expect(section.getByRole("heading", { name: "Email notifications" })).toBeVisible();
  const preference = await page.request.get("/api/admin/notification-preferences");
  expect(preference.status()).toBe(200);
  const result = await preference.json() as { enabled: boolean; deliveryAvailable: boolean };
  const toggle = section.getByRole("checkbox", { name: /generic administrator email notifications/i });
  await expect(toggle).toBeVisible();
  if (!result.deliveryAvailable) {
    await expect(section.getByText(/Email delivery is unavailable/i)).toBeVisible();
    await expect(toggle).toBeDisabled();
    const enable = await page.request.post("/api/admin/notification-preferences", { headers: { origin: new URL(page.url()).origin }, data: { enabled: true } });
    expect(enable.status()).toBe(409);
    const after = await page.request.get("/api/admin/notification-preferences");
    expect((await after.json() as { enabled: boolean }).enabled).toBe(false);
  } else await expect(toggle).toBeEnabled();
});
