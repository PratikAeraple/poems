import { expect, test } from "@playwright/test";

test("reader account login, saved favourites, logout, and email-disabled signup stay private", async ({ page }) => {
  await page.goto("/");
  const origin = new URL(page.url()).origin;
  const crossOrigin = await page.request.post("/api/readers/login", { headers: { origin: "https://attacker.invalid" }, data: { email: "reader-test@example.invalid", password: "test-reader-password-123!" } });
  expect(crossOrigin.status()).toBe(403);
  const anonymousSave = await page.request.post("/api/readers/favourites/test-poem-synthetic", { headers: { origin } });
  expect(anonymousSave.status()).toBe(401);
  const registration = await page.request.post("/api/readers/register", { headers: { origin }, data: { email: `reader-${Date.now()}@example.invalid`, displayName: "Synthetic Reader", password: "test-reader-password-123!" } });
  expect(registration.status()).toBe(503);
  expect(await registration.json()).toMatchObject({ error: "reader_registration_unavailable" });
  const reset = await page.request.post("/api/readers/reset", { headers: { origin }, data: { email: "reader-test@example.invalid" } });
  expect(reset.status()).toBe(202);
  expect(await reset.json()).toMatchObject({ submitted: true });

  await page.goto("/account/login");
  await page.getByLabel("Email address").fill("reader-test@example.invalid");
  await page.getByLabel("Password").fill("test-reader-password-123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { name: "Hello, Synthetic Reader." })).toBeVisible();
  await page.goto("/poems/test-poem-synthetic");
  await page.getByRole("button", { name: "Save to reading list" }).click();
  await expect(page.getByRole("button", { name: "Remove from reading list" })).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("link", { name: "A Synthetic Test Poem" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/account");
  await expect(page).toHaveURL(/\/account\/login/);
  await page.getByLabel("Email address").fill("reader-other@example.invalid");
  await page.getByLabel("Password").fill("test-reader-password-123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { name: "Hello, Other Synthetic Reader." })).toBeVisible();
  await expect(page.getByRole("link", { name: "A Synthetic Test Poem" })).toHaveCount(0);
});
