import { expect, test } from "@playwright/test";
import argon2 from "argon2";
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { hashToken } from "@/lib/crypto";

test("reader account login, saved favourites, logout, and email-disabled signup stay private", async ({ page }) => {
  await page.goto("/");
  const origin = new URL(page.url()).origin;
  const crossOrigin = await page.request.post("/api/readers/login", { headers: { origin: "https://attacker.invalid" }, data: { email: "reader-test@example.invalid", password: "test-reader-password-123!" } });
  expect(crossOrigin.status()).toBe(403);
  const anonymousSave = await page.request.post("/api/readers/favourites/test-poem-synthetic", { headers: { origin } });
  expect(anonymousSave.status()).toBe(401);
  expect((await page.request.get("/api/readers/me/avatar")).status()).toBe(401);
  expect((await page.request.get("/api/readers/me/export")).status()).toBe(401);
  expect((await page.request.post("/api/readers/me/avatar", { headers: { origin: "https://attacker.invalid" }, multipart: { file: { name: "avatar.png", mimeType: "image/png", buffer: Buffer.from("not-an-image") } } })).status()).toBe(403);
  const registration = await page.request.post("/api/readers/register", { headers: { origin }, data: { email: `reader-${Date.now()}@example.invalid`, displayName: "Synthetic Reader", password: "test-reader-password-123!" } });
  expect(registration.status()).toBe(503);
  expect(await registration.json()).toMatchObject({ error: "reader_registration_unavailable" });
  const crossOriginProfile = await page.request.patch("/api/readers/me", { headers: { origin: "https://attacker.invalid" }, data: { displayName: "Changed from elsewhere" } });
  expect(crossOriginProfile.status()).toBe(403);
  const anonymousProfile = await page.request.patch("/api/readers/me", { headers: { origin }, data: { displayName: "No account" } });
  expect(anonymousProfile.status()).toBe(401);
  expect((await page.request.post("/api/readers/email-change", { headers: { origin }, data: { email: "new-reader@example.invalid" } })).status()).toBe(401);
  expect((await page.request.post("/api/readers/email-change", { headers: { origin: "https://attacker.invalid" }, data: { email: "new-reader@example.invalid" } })).status()).toBe(403);
  const anonymousLink = await page.request.patch("/api/readers/analytics-link", { headers: { origin }, data: { linked: true } });
  expect(anonymousLink.status()).toBe(401);
  const disabledGoogleStart = await page.request.get("/api/readers/google/start", { maxRedirects: 0 });
  expect(disabledGoogleStart.status()).toBe(404);
  const reset = await page.request.post("/api/readers/reset", { headers: { origin }, data: { email: "reader-test@example.invalid" } });
  expect(reset.status()).toBe(202);
  expect(await reset.json()).toMatchObject({ submitted: true });

  await page.goto("/account/login");
  await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveCount(0);
  await page.getByLabel("Email address").fill("reader-test@example.invalid");
  await page.getByLabel("Password").fill("test-reader-password-123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  // Browser projects share one isolated CI database; an earlier project may
  // already have exercised the persistent display-name update.
  await expect(page.getByRole("heading", { name: /^Hello, .+\.$/ })).toBeVisible();
  const currentEmail = "reader-test@example.invalid";
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Email address" })).toBeVisible();
  await page.getByLabel("New email address").fill(`change-form-${Date.now()}@example.invalid`);
  await page.getByRole("button", { name: "Send confirmation link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Email delivery is not configured" })).toBeVisible();
  const inspection = new PrismaClient();
  try {
    const unchangedReader = await inspection.reader.findUnique({ where: { email: currentEmail }, select: { email: true, pendingEmail: true } });
    expect(unchangedReader).toEqual({ email: currentEmail, pendingEmail: null });
  } finally { await inspection.$disconnect(); }
  await page.goto("/");
  const unlinkedStatus = await page.request.get("/api/readers/analytics-link");
  expect(unlinkedStatus.status()).toBe(200);
  expect(await unlinkedStatus.json()).toEqual({ eligible: false, linked: false });
  const consentRequired = await page.request.patch("/api/readers/analytics-link", { headers: { origin }, data: { linked: true } });
  expect(consentRequired.status()).toBe(409);
  const analyticsChoice = await page.request.post("/api/analytics/consent", { headers: { origin }, data: { choice: "accepted" } });
  expect(analyticsChoice.status()).toBe(204);
  await page.goto("/account");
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
  await expect(page.locator(".account-profile").first().getByRole("status")).toContainText("display name was updated");
  await expect(page.getByRole("heading", { name: `Hello, ${updatedName}.` })).toBeVisible();
  const avatar = page.locator("#reader-avatar-file");
  await avatar.setInputFiles({ name: "reader-avatar.png", mimeType: "image/png", buffer: await sharp({ create: { width: 24, height: 16, channels: 3, background: "#765" } }).png().toBuffer() });
  await page.getByRole("button", { name: "Save photo" }).click();
  await expect(page.locator(".reader-avatar-controls [role=status]")).toContainText("Profile photo updated");
  const avatarImage = page.locator(".reader-avatar-preview");
  await expect(avatarImage).toBeVisible();
  const avatarUrl = await avatarImage.getAttribute("src");
  const avatarResponse = await page.request.get(new URL(avatarUrl!, origin).toString());
  expect(avatarResponse.status()).toBe(200);
  expect(avatarResponse.headers()["cache-control"]).toContain("no-store");
  expect(avatarResponse.headers()["content-type"]).toBe("image/png");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.locator(".reader-avatar-controls [role=status]")).toContainText("Profile photo removed");
  await expect(page.locator(".reader-avatar-preview")).toHaveCount(0);
  await page.goto("/poems/test-poem-synthetic");
  const favouriteButton = page.locator(".reader-favourite-control button");
  if (await favouriteButton.getAttribute("aria-pressed") === "true") await favouriteButton.click();
  await favouriteButton.click();
  await expect(page.getByRole("button", { name: "Remove from reading list" })).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("link", { name: "A Synthetic Test Poem" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download my account data" })).toBeVisible();
  const accountExport = await page.request.get("/api/readers/me/export");
  expect(accountExport.status()).toBe(200);
  expect(accountExport.headers()["cache-control"]).toContain("no-store");
  const accountData = await accountExport.json();
  expect(accountData.account).toMatchObject({ email: "reader-test@example.invalid", displayName: updatedName });
  expect(accountData.savedPublicPoems).toContainEqual(expect.objectContaining({ slug: "test-poem-synthetic" }));
  expect(accountData.linkedAnalytics.visitors).toHaveLength(0);
  expect(accountData).not.toHaveProperty("passwordHash");
  expect(accountData).not.toHaveProperty("readerSessions");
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
  const otherAccountExport = await page.request.get("/api/readers/me/export");
  expect(otherAccountExport.status()).toBe(200);
  expect((await otherAccountExport.json()).savedPublicPoems).toEqual([]);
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

test("verified email change consumes one token and revokes reader sessions", async ({ page }) => {
  const db = new PrismaClient();
  const suffix = randomUUID();
  const oldEmail = `email-change-old-${suffix}@example.invalid`;
  const newEmail = `email-change-new-${suffix}@example.invalid`;
  const token = randomBytes(32).toString("base64url");
  let readerId: string | undefined;
  try {
    const reader = await db.reader.create({ data: { email: oldEmail, displayName: "Email Change Reader", verifiedAt: new Date(), pendingEmail: newEmail } });
    readerId = reader.id;
    await db.readerSession.create({ data: { readerId, tokenHash: hashToken(randomBytes(32).toString("base64url")), expiresAt: new Date(Date.now() + 60_000) } });
    await db.readerToken.create({ data: { readerId, tokenHash: hashToken(token), kind: "CHANGE_EMAIL", expiresAt: new Date(Date.now() + 60_000) } });
    await page.goto("/");
    const origin = new URL(page.url()).origin;
    const confirmed = await page.request.post("/api/readers/email-change/complete", { headers: { origin }, data: { token } });
    expect(confirmed.status()).toBe(200);
    expect(await confirmed.json()).toEqual({ changed: true });
    const readerAfter = await db.reader.findUnique({ where: { id: readerId }, select: { email: true, pendingEmail: true } });
    const tokenAfter = await db.readerToken.findUnique({ where: { tokenHash: hashToken(token) }, select: { usedAt: true } });
    const sessionsAfter = await db.readerSession.findMany({ where: { readerId }, select: { revokedAt: true } });
    expect(readerAfter).toEqual({ email: newEmail, pendingEmail: null });
    expect(tokenAfter?.usedAt).not.toBeNull();
    expect(sessionsAfter.length).toBe(1);
    expect(sessionsAfter[0].revokedAt).not.toBeNull();
    expect((await page.request.post("/api/readers/email-change/complete", { headers: { origin }, data: { token } })).status()).toBe(400);
  } finally {
    if (readerId) await db.reader.delete({ where: { id: readerId } }).catch(() => undefined);
    await db.$disconnect();
  }
});

test("reader password change verifies the current credential and revokes every session", async ({ page }) => {
  const db = new PrismaClient();
  const email = `reader-password-${randomUUID()}@example.invalid`;
  const currentPassword = "temporary-current-reader-password-123!";
  const newPassword = "temporary-new-reader-password-456!";
  let readerId: string | undefined;
  try {
    const reader = await db.reader.create({ data: { email, displayName: "Password Change Reader", passwordHash: await argon2.hash(currentPassword, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }), verifiedAt: new Date() } });
    readerId = reader.id;
    const otherDeviceToken = randomBytes(32).toString("base64url");
    await db.readerSession.create({ data: { readerId, tokenHash: hashToken(otherDeviceToken), expiresAt: new Date(Date.now() + 60_000) } });
    await page.goto("/");
    const origin = new URL(page.url()).origin;
    expect((await page.request.post("/api/readers/password", { headers: { origin: "https://attacker.invalid" }, data: { currentPassword, newPassword } })).status()).toBe(403);
    await page.goto("/account/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill(currentPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);
    const incorrect = await page.request.post("/api/readers/password", { headers: { origin }, data: { currentPassword: "incorrect-current-password", newPassword } });
    expect(incorrect.status()).toBe(400);
    expect(await incorrect.json()).toEqual({ error: "current_password_incorrect" });
    await page.getByLabel("Current password").fill(currentPassword);
    await page.getByLabel("New password", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirm new password", { exact: true }).fill(`${newPassword}mismatch`);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.locator(".account-profile").nth(2).getByRole("status")).toContainText("do not match");
    await page.getByLabel("Confirm new password", { exact: true }).fill(newPassword);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page).toHaveURL(/\/account\/login\?password=changed/);
    const sessions = await db.readerSession.findMany({ where: { readerId }, select: { revokedAt: true } });
    expect(sessions).toHaveLength(2);
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);
    const rejectedOldPassword = await page.request.post("/api/readers/login", { headers: { origin }, data: { email, password: currentPassword } });
    expect(rejectedOldPassword.status()).toBe(401);
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill(newPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);
  } finally {
    if (readerId) await db.reader.delete({ where: { id: readerId } }).catch(() => undefined);
    await db.$disconnect();
  }
});

test("Google-only reader accounts do not show a local password change form", async ({ page }) => {
  const db = new PrismaClient();
  const suffix = randomUUID();
  let readerId: string | undefined;
  try {
    const reader = await db.reader.create({ data: { email: `reader-google-only-${suffix}@example.invalid`, displayName: "Google Reader", googleSubject: `google-test-${suffix}`, verifiedAt: new Date() } });
    readerId = reader.id;
    const token = randomBytes(32).toString("base64url");
    await db.readerSession.create({ data: { readerId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60_000) } });
    await page.goto("/");
    const origin = new URL(page.url());
    await page.context().addCookies([{ name: "poems-reader-session", value: token, url: origin.origin, httpOnly: true, secure: origin.protocol === "https:", sameSite: "Lax" }]);
    await page.goto("/account");
    const security = page.locator(".account-profile").filter({ has: page.getByRole("heading", { name: "Password and sessions" }) });
    await expect(security).toContainText("does not have a local password to change");
    await expect(security.getByLabel("Current password")).toHaveCount(0);
  } finally {
    if (readerId) await db.reader.delete({ where: { id: readerId } }).catch(() => undefined);
    await db.$disconnect();
  }
});
