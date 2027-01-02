import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";

test("heatmap offers historical publication timing only with a measured session sample", async ({ page }) => {
  const db = new PrismaClient();
  const visitorId = randomBytes(6).toString("hex").toUpperCase();
  const stamp = new Date(Date.now() - 5_000);
  try {
    const visitor = await db.analyticsVisitor.create({ data: { reference: visitorId, consentedAt: stamp, firstSeenAt: stamp, lastSeenAt: stamp, deviceType: "desktop" } });
    await db.analyticsSession.createMany({ data: Array.from({ length: 20 }, () => ({
      visitorId: visitor.id,
      reference: randomBytes(6).toString("hex").toUpperCase(),
      // Keep every fixture in one Toronto hour bucket even when CI runs near
      // an hour boundary; the test is about thresholding, not time bucketing.
      startedAt: stamp,
      lastActiveAt: stamp,
      entryPath: "/",
      exitPath: "/poems/test-poem-synthetic",
      source: "direct",
      activeSeconds: 240,
      pageViews: 2,
    })) });
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("test-owner@example.invalid");
    await page.getByLabel("Password").fill("not-a-production-password-123");
    const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
    await page.getByLabel("Authenticator code").fill(totp.generate());
    await page.getByRole("button", { name: "Sign in securely" }).click();
    await expect(page).toHaveURL(/\/admin(?:\?.*)?$/);
    await page.goto("/admin/analytics/heatmap?range=30d");
    await expect(page.getByRole("heading", { name: "Sessions by Toronto weekday and hour" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Historical reading window" })).toBeVisible();
    const readingWindow = page.getByRole("heading", { name: "Historical reading window" }).locator("..", { hasText: "Toronto time" });
    await expect(readingWindow).toContainText(/\d+ minutes from \d+ sessions/);
    const recordedSessionCount = Number((await readingWindow.textContent())?.match(/from (\d+) sessions/)?.[1]);
    expect(recordedSessionCount).toBeGreaterThanOrEqual(20);
    await expect(page.getByText(/past observed activity, not a forecast/)).toBeVisible();
  } finally {
    await db.analyticsVisitor.deleteMany({ where: { reference: visitorId } });
    await db.$disconnect();
  }
});
