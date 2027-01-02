import AxeBuilder from "@axe-core/playwright";
import * as OTPAuth from "otpauth";
import { expect, test, type Page } from "@playwright/test";

async function checkAccessibility(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag21a", "wcag22aa"]).analyze();
  const violations = results.violations.map((item) => `${label}: ${item.id} (${item.impact ?? "unknown"}) ${item.help}; ${item.nodes.map((node) => node.target.join(", ")).join(" | ")}`);
  expect(violations, `Accessibility violations:\n${violations.join("\n")}`).toEqual([]);
}

test("public home, poem reading, and privacy pages pass automated WCAG checks", async ({ page }) => {
  await page.goto("/");
  await checkAccessibility(page, "home");
  await page.goto("/poems/test-poem-synthetic");
  await checkAccessibility(page, "poem");
  await page.goto("/privacy");
  await checkAccessibility(page, "privacy");
});

test("authenticated admin overview, analytics, settings, and editor pass automated WCAG checks", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/admin/login");
  await checkAccessibility(page, "admin sign-in");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await checkAccessibility(page, "admin overview");
  await page.goto("/admin/analytics");
  await checkAccessibility(page, "analytics overview");
  await page.goto("/admin/settings");
  await checkAccessibility(page, "appearance settings");
  await page.goto("/admin/poems/new");
  await checkAccessibility(page, "writing studio");
});
