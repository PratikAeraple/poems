import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";

test("administrator can snapshot, chapter, order and export a private book project", async ({ page }) => {
  const title = `CI book ${test.info().project.name}-${Date.now()}`;
  const unauthenticated = await page.request.get("/api/admin/publishing/books/not-a-real-book?format=epub");
  expect(unauthenticated.status()).toBe(401);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/publishing/books");
  await page.getByLabel("Book title").fill(title);
  const poemOption = page.locator('select[name="poemIds"] option').filter({ hasText: "A Synthetic Test Poem" }).first();
  const poemId = await poemOption.getAttribute("value");
  expect(poemId).toBeTruthy();
  await page.locator('select[name="poemIds"]').selectOption(poemId!);
  await page.getByRole("button", { name: "Create manuscript project" }).click();
  await expect(page).toHaveURL(/\/admin\/publishing\/books\/[a-z0-9]+\?created=1$/);
  await expect(page.locator(".admin-page-title h2")).toHaveText(title);

  await page.getByRole("textbox", { name: "Title", exact: true }).fill(`${title} revised`);
  await page.getByRole("button", { name: "Save book details" }).click();
  await expect(page.locator(".admin-page-title h2")).toHaveText(`${title} revised`);
  await page.getByLabel("Chapter title").fill("Letters never sent");
  await page.getByRole("button", { name: "Add chapter" }).click();
  await expect(page.getByRole("heading", { name: "Letters never sent" })).toBeVisible();
  await page.getByLabel("Move A Synthetic Test Poem to chapter").selectOption({ label: "Letters never sent" });
  await page.getByRole("button", { name: "Move chapter", exact: true }).click();
  await expect(page.getByText("This chapter is empty.")).toHaveCount(1);
  await page.getByRole("button", { name: "Move chapter Letters never sent up" }).click();
  await expect(page.locator(".book-section h4").first()).toHaveText("Letters never sent");
  const chapterOne = page.locator(".book-section").filter({ has: page.getByRole("heading", { name: "Chapter 1" }) });
  await chapterOne.getByLabel("Add a poem snapshot").selectOption(poemId!);
  await chapterOne.getByRole("button", { name: "Add snapshot" }).click();
  await expect(page).toHaveURL(/entry=added/);
  await expect(chapterOne.locator(".book-entry-list strong").filter({ hasText: "A Synthetic Test Poem" })).toHaveCount(1);

  const bookId = new URL(page.url()).pathname.split("/").at(-1);
  const epub = await page.request.get(`/api/admin/publishing/books/${bookId}?format=epub`);
  expect(epub.status()).toBe(200);
  expect(epub.headers()["content-type"]).toContain("application/epub+zip");
  expect((await epub.body()).subarray(0, 2).toString()).toBe("PK");
  const docx = await page.request.get(`/api/admin/publishing/books/${bookId}?format=docx`);
  expect(docx.status()).toBe(200);
  expect(docx.headers()["content-type"]).toContain("wordprocessingml.document");
  expect((await docx.body()).subarray(0, 2).toString()).toBe("PK");
  const pdf = await page.request.get(`/api/admin/publishing/books/${bookId}?format=pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
