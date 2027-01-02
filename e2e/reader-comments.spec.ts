import { expect, test } from "@playwright/test";
import * as OTPAuth from "otpauth";
import JSZip from "jszip";

test("reader comments require review and an administrator can approve one", async ({ page }) => {
  // Each retry gets a new writing record. The first attempt may have already
  // approved its own row before a later browser assertion failed.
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

  await page.goto("/guestbook");
  await expect(page).toHaveURL(/\/about$/);
  const removedGuestbookApi = await page.request.post("/api/guestbook", { data: { name: "Synthetic", body: "not retained" } });
  expect(removedGuestbookApi.status()).toBe(404);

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
  const archiveZip = await JSZip.loadAsync(await archive.body());
  // The shared synthetic poem fixture has no saved revision until an editor
  // workflow creates one. Verify the current source is present here; archived
  // revision preservation is covered by the focused unit test.
  const sourcePoem = await archiveZip.file("poems/test-poem-synthetic.json")?.async("string");
  expect(sourcePoem).toContain("A Synthetic Test Poem");
  await page.goto("/admin/comments?status=PENDING");
  const item = page.locator(".comment-moderation-item").filter({ hasText: body });
  await expect(item).toBeVisible();
  await item.getByRole("button", { name: "Approve" }).click();
  await expect(page).toHaveURL(/updated=1/);
  await page.goto("/poems/test-poem-synthetic");
  await expect(page.locator(".poem-comment-list")).toContainText(body);
  const reply = `A moderated reply ${suffix}`;
  const replyContext = await page.context().browser()!.newContext();
  const replyPage = await replyContext.newPage();
  await replyPage.goto(new URL("/poems/test-poem-synthetic", page.url()).toString());
  const parentComment = replyPage.locator(".poem-comment").filter({ hasText: body }).first();
  await parentComment.getByRole("button", { name: "Reply" }).click();
  await replyPage.getByLabel("Display name").fill(name);
  await replyPage.getByLabel("Comment").fill(reply);
  await replyPage.getByRole("button", { name: "Submit reply for review" }).click();
  await expect(replyPage.locator(".comment-success")).toContainText("waiting for review");
  await expect(replyPage.locator(".poem-comment-list")).not.toContainText(reply);
  await replyContext.close();
  await page.goto("/admin/comments?status=PENDING");
  const pendingReply = page.locator(".comment-moderation-item").filter({ hasText: reply });
  await expect(pendingReply).toContainText(`Reply to ${name}`);
  await pendingReply.getByRole("button", { name: "Approve" }).click();
  await expect(page).toHaveURL(/updated=1/);
  await page.goto("/poems/test-poem-synthetic");
  await expect(page.locator(".poem-comment").filter({ hasText: body }).locator(".poem-comment-replies")).toContainText(reply);
  const lateReply = `A reply after parent change ${suffix}`;
  const lateContext = await page.context().browser()!.newContext();
  const latePage = await lateContext.newPage();
  await latePage.goto(new URL("/poems/test-poem-synthetic", page.url()).toString());
  await latePage.locator(".poem-comment").filter({ hasText: body }).first().getByRole("button", { name: "Reply" }).click();
  await latePage.getByLabel("Display name").fill(name);
  await latePage.getByLabel("Comment").fill(lateReply);
  await latePage.getByRole("button", { name: "Submit reply for review" }).click();
  await expect(latePage.locator(".comment-success")).toContainText("waiting for review");
  await lateContext.close();
  await page.goto("/admin/comments?status=APPROVED");
  const approvedParent = page.locator(".comment-moderation-item").filter({ hasText: body }).last();
  await approvedParent.getByRole("button", { name: "Reject" }).click();
  await expect(page).toHaveURL(/updated=1/);
  await page.goto("/admin/comments?status=PENDING");
  const nowOrphanedReply = page.locator(".comment-moderation-item").filter({ hasText: lateReply });
  await nowOrphanedReply.getByRole("button", { name: "Approve" }).click();
  await expect(page).toHaveURL(/error=reply-parent/);
  await expect(nowOrphanedReply.locator(".badge-pending")).toBeVisible();
  await page.goto("/poems/test-poem-synthetic");
  await expect(page.locator(".poem-comment-list")).not.toContainText(body);
  await expect(page.locator(".poem-comment-list")).not.toContainText(reply);
  await page.goto("/admin/guestbook?status=PENDING");
  await expect(page).toHaveURL(/\/admin\/messages$/);
});
