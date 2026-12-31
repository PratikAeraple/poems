import { expect, test } from "@playwright/test";

test("analytics stays off until explicit consent and stops after withdrawal", async ({ page }) => {
  const protectedResponse = await page.request.get("/api/admin/analytics/live");
  expect(protectedResponse.status()).toBe(401);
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
  await page.goto("/poems/test-poem-synthetic#analytics-preferences");
  await page.getByRole("button", { name: "Decline" }).click();
  const countAfterWithdrawal = events.length;
  await page.goto("/poems/test-poem-synthetic");
  await page.waitForTimeout(1800);
  expect(events).toHaveLength(countAfterWithdrawal);
  expect((await page.context().cookies()).some((cookie) => cookie.name === "poems-analytics-visitor")).toBe(false);
});
