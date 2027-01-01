import { expect, test } from "@playwright/test";
import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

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
  const crossOriginProfile = await page.request.patch("/api/readers/me", { headers: { origin: "https://attacker.invalid" }, data: { displayName: "Changed from elsewhere" } });
  expect(crossOriginProfile.status()).toBe(403);
  const anonymousProfile = await page.request.patch("/api/readers/me", { headers: { origin }, data: { displayName: "No account" } });
  expect(anonymousProfile.status()).toBe(401);
  const anonymousLink = await page.request.patch("/api/readers/analytics-link", { headers: { origin }, data: { linked: true } });
  expect(anonymousLink.status()).toBe(401);
  const reset = await page.request.post("/api/readers/reset", { headers: { origin }, data: { email: "reader-test@example.invalid" } });
  expect(reset.status()).toBe(202);
  expect(await reset.json()).toMatchObject({ submitted: true });

  await page.goto("/account/login");
  await page.getByLabel("Email address").fill("reader-test@example.invalid");
  await page.getByLabel("Password").fill("test-reader-password-123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  // Browser projects share one isolated CI database; an earlier project may
  // already have exercised the persistent display-name update.
  await expect(page.getByRole("heading", { name: /^Hello, .+\.$/ })).toBeVisible();
  const unlinkedStatus = await page.request.get("/api/readers/analytics-link");
  expect(unlinkedStatus.status()).toBe(200);
  expect(await unlinkedStatus.json()).toEqual({ eligible: false, linked: false });
  const consentRequired = await page.request.patch("/api/readers/analytics-link", { headers: { origin }, data: { linked: true } });
  expect(consentRequired.status()).toBe(409);
  const analyticsChoice = await page.request.post("/api/analytics/consent", { headers: { origin }, data: { choice: "accepted" } });
  expect(analyticsChoice.status()).toBe(204);
  await page.reload();
  await page.getByRole("button", { name: "Link this browser" }).click();
  await expect(page.getByText("This browser is linked to your reader profile.")).toBeVisible();
  const crossOriginLink = await page.request.patch("/api/readers/analytics-link", { headers: { origin: "https://attacker.invalid" }, data: { linked: false } });
  expect(crossOriginLink.status()).toBe(403);
  const linkedStatus = await page.request.get("/api/readers/analytics-link");
  expect(await linkedStatus.json()).toEqual({ eligible: true, linked: true });
  await page.getByRole("button", { name: "Unlink this browser" }).click();
  await expect(page.getByText("This browser’s activity is no longer linked to your profile.")).toBeVisible();
  const unlinkedAgain = await page.request.get("/api/readers/analytics-link");
  expect(await unlinkedAgain.json()).toEqual({ eligible: true, linked: false });
  await page.getByRole("button", { name: "Link this browser" }).click();
  await expect(page.getByText("This browser is linked to your reader profile.")).toBeVisible();
  const withdrawn = await page.request.delete("/api/analytics/consent", { headers: { origin } });
  expect(withdrawn.status()).toBe(204);
  const afterWithdrawal = await page.request.get("/api/readers/analytics-link");
  expect(await afterWithdrawal.json()).toEqual({ eligible: false, linked: false });
  const invalidProfile = await page.request.patch("/api/readers/me", { headers: { origin }, data: { displayName: "\u0000" } });
  expect(invalidProfile.status()).toBe(400);
  const updatedName = `Reader ${randomUUID().slice(0, 8)}`;
  await page.getByLabel("Display name").fill(updatedName);
  await page.getByRole("button", { name: "Save display name" }).click();
  await expect(page.locator(".account-profile [role=status]")).toContainText("display name was updated");
  await expect(page.getByRole("heading", { name: `Hello, ${updatedName}.` })).toBeVisible();
  await page.goto("/poems/test-poem-synthetic");
  const favouriteButton = page.locator(".reader-favourite-control button");
  if (await favouriteButton.getAttribute("aria-pressed") === "true") await favouriteButton.click();
  await favouriteButton.click();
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

test("reader can permanently delete their account and saved list", async ({ page }) => {
  const db = new PrismaClient();
  const email = `reader-delete-${randomUUID()}@example.invalid`;
  const password = "temporary-reader-account-password-123!";
  let readerId: string | undefined;
  try {
    const poem = await db.poem.findUniqueOrThrow({ where: { slug: "test-poem-synthetic" }, select: { id: true } });
    const reader = await db.reader.create({ data: { email, displayName: "Disposable Reader", passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }), verifiedAt: new Date() } });
    readerId = reader.id;
    await db.readerFavourite.create({ data: { readerId, poemId: poem.id } });
    await page.goto("/account/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete reader account" }).click();
    await expect(page).toHaveURL("/");
    expect(await db.reader.count({ where: { id: readerId } })).toBe(0);
    expect(await db.readerFavourite.count({ where: { readerId } })).toBe(0);
  } finally {
    if (readerId) await db.reader.deleteMany({ where: { id: readerId } });
    await db.$disconnect();
  }
});
