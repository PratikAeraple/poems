import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import * as OTPAuth from "otpauth";

test("public reading and owner dashboard remain legible across viewport classes", async ({ page }) => {
  const appErrors: string[] = [];
  const isCancelledWebKitPrefetch = (message: string) => test.info().project.name === "webkit" && message.includes("_rsc=") && /access control checks/i.test(message);
  page.on("pageerror", (error) => { if (!isCancelledWebKitPrefetch(error.message)) appErrors.push(error.message); });
  page.on("console", (message) => {
    const text = message.text();
    // WebKit reports cancelled same-origin Next.js RSC prefetches as console errors during route changes.
    if (message.type() === "error" && !isCancelledWebKitPrefetch(text)) appErrors.push(`${text} at ${message.location().url}`);
  });
  page.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText ?? "unknown";
    if (!["net::ERR_ABORTED", "NS_BINDING_ABORTED", "Load request cancelled"].includes(reason)
      && !isCancelledWebKitPrefetch(`${request.url()} ${reason}`)) appErrors.push(`request failed ${request.url()} ${reason}`);
  });
  const cssFailures: string[] = [];
  page.on("response", (response) => { if (response.url().includes("/_next/static/css/") && response.status() >= 400) cssFailures.push(`${response.status()} ${response.url()}`); });
  const homeResponse = await page.goto("/");
  expect(await homeResponse?.headerValue("content-security-policy")).not.toContain("upgrade-insecure-requests");
  await expect(page.getByRole("heading", { name: /some things are easier to write than to say/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /read the poems/i })).toBeVisible();
  await page.goto("/poems/test-poem-synthetic");
  await expect(page.getByRole("heading", { name: "A Synthetic Test Poem" })).toBeVisible();
  await expect(page.getByRole("button", { name: /appreciate this poem/i })).toBeVisible();
  if (test.info().project.name === "chromium") {
    await page.getByRole("button", { name: /appreciate this poem/i }).click();
    await expect(page.getByRole("button", { name: /appreciated/i })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: /appreciated/i }).click();
    await expect(page.getByRole("button", { name: /appreciate this poem/i })).toHaveAttribute("aria-pressed", "false");
    await expect.poll(async () => (await page.context().cookies()).some((cookie) => cookie.name === "poems-like-browser")).toBe(false);
  }
  await expect(page.locator(".print-only")).toHaveCSS("display", "none");
  await page.goto("/poems/test-poem-scheduled");
  await expect(page.getByRole("heading", { name: "A Due Scheduled Test Piece" })).toBeVisible();
  await page.goto("/search?q=Synthetic");
  await expect(page.getByRole("link", { name: "A Synthetic Test Poem" })).toBeVisible();
  await page.goto("/random");
  await expect(page).toHaveURL(/\/poems\/test-poem-(synthetic|scheduled|protection-(chromium|firefox|webkit))$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".mobile-menu summary").click();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Search" })).toBeVisible();
  for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: width >= 1280 ? 900 : 820 });
    await page.waitForTimeout(70);
    const size = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(size.scroll, `public horizontal overflow at ${width}px`).toBeLessThanOrEqual(size.viewport + 1);
    if ([390, 768, 1440, 2560].includes(width)) {
      await mkdir("artifacts/visual", { recursive: true });
      await page.screenshot({ path: `artifacts/visual/${test.info().project.name}-public-${width}.png`, fullPage: true });
    }
  }
  await expect.poll(() => cssFailures).toEqual([]);
  expect(appErrors).toEqual([]);
});

test("administrator authentication, responsive shell and draft publishing workflow", async ({ page }) => {
  const projectName = `${test.info().project.name}-${test.info().retry}`;
  const collectionName = `A test collection ${projectName}`;
  const collectionSlug = `a-test-collection-${projectName}`;
  const draftTitle = `A private test draft ${projectName}`;
  const draftSlug = `a-private-test-draft-${projectName}`;
  const appErrors: string[] = [];
  page.on("pageerror", (error) => {
    const message = error.message;
    if (!(test.info().project.name === "webkit" && message.includes("_rsc=") && /access control checks/i.test(message))) appErrors.push(message);
  });
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("test-owner@example.invalid");
  await page.getByLabel("Password").fill("not-a-production-password-123");
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP"), digits: 6, period: 30, algorithm: "SHA1" });
  await page.getByLabel("Authenticator code").fill(totp.generate());
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  const sessionCookie = (await page.context().cookies()).find((cookie) => cookie.name === "poems-test-session");
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Strict");
  expect(sessionCookie?.secure).toBe(false); // CI uses an exact localhost origin over HTTP.
  await expect(page.getByRole("heading", { name: /good evening, test/i })).toBeVisible();
  await expect(page.getByText("Privacy by default")).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.locator(".admin-page-title h2")).toHaveText("Administrators");
  await expect(page.getByRole("heading", { name: /^Test Owner/ })).toBeVisible();
  await page.goto("/admin/activity");
  await expect(page.locator(".admin-page-title h2")).toHaveText("Activity log");
  await expect(page.getByRole("cell", { name: "Signed in" }).first()).toBeVisible();
  await page.goto("/admin/settings");
  await expect(page.getByLabel("Website name")).toHaveValue("Words by Simran");
  await page.goto("/admin/settings/content-protection");
  await expect(page.locator(".admin-page-title h2")).toHaveText("Content protection");
  await expect(page.getByLabel("Watermark text")).toHaveValue("© {author} · poems.brutehack.com");
  await expect(page.getByRole("img", { name: "Watermark preview: © Simran · poems.brutehack.com" })).toBeVisible();
  await expect(page.getByLabel("Record consented protection interactions")).toBeChecked();
  await expect(page.getByLabel("Restrict text selection")).toBeChecked();
  if (test.info().project.name === "chromium") {
    await page.getByLabel("Copy warning").fill("CI protection settings round trip.");
    await page.getByLabel("Watermark text").fill("© {author} · browser preview test");
    await expect(page.getByRole("img", { name: "Watermark preview: © Simran · browser preview test" })).toBeVisible();
    await page.getByLabel("Watermark text").fill("© {author} · poems.brutehack.com");
    await page.getByLabel("Record consented protection interactions").uncheck();
    await page.getByRole("button", { name: "Save protection settings" }).click();
    await expect(page.getByRole("status")).toContainText("saved");
    await page.reload();
    await expect(page.getByLabel("Copy warning")).toHaveValue("CI protection settings round trip.");
    await expect(page.getByLabel("Record consented protection interactions")).not.toBeChecked();
    await page.getByLabel("Protection preset").selectOption("maximum");
    await page.getByLabel("Record consented protection interactions").check();
    await page.getByRole("button", { name: "Save protection settings" }).click();
    await expect(page.getByRole("status")).toContainText("saved");
  }
  const overrideSlug = `test-poem-protection-${test.info().project.name}`;
  await page.goto("/admin/poems");
  await page.getByRole("link", { name: `Synthetic protection fixture ${test.info().project.name}` }).click();
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByLabel("Poem protection")).toHaveValue("inherit");
  if (test.info().project.name === "chromium") {
    await page.getByLabel("Poem protection").selectOption("custom");
    await page.getByLabel("Enable protection").uncheck();
    await page.getByRole("button", { name: "Save poem protection" }).click();
    await expect(page.getByRole("status")).toContainText("saved");
    await page.goto(`/poems/${overrideSlug}`);
    await expect(page.locator(".protected-writing")).not.toHaveClass(/is-unselectable/);
    await expect(page.locator(".is-print-restricted")).toHaveCount(0);
    await page.goto("/admin/poems");
    await page.getByRole("link", { name: `Synthetic protection fixture ${test.info().project.name}` }).click();
    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByLabel("Poem protection")).toHaveValue("custom");
    await page.getByLabel("Poem protection").selectOption("inherit");
    await page.getByRole("button", { name: "Save poem protection" }).click();
    await expect(page.getByRole("status")).toContainText("saved");
  } else {
    await expect(page.getByLabel("Enable protection")).toBeChecked();
  }
  await page.goto("/poems/test-poem-synthetic");
  await expect(page.locator(".protected-writing")).toHaveClass(/is-unselectable/);
  await expect(page.locator(".is-print-restricted")).toHaveCount(1);
  await expect(page.locator(".print-only")).toHaveCSS("display", "none");
  await page.goto("/admin/analytics");
  await expect(page.getByRole("heading", { name: "Reader activity" })).toBeVisible();
  await expect(page.getByText("Only activity from visitors who accepted analytics is included.")).toBeVisible();
  await expect(page.getByText("Average active session", { exact: true })).toBeVisible();
  await expect(page.getByText("Pages per session", { exact: true })).toBeVisible();
  await expect(page.getByText("Scroll completion estimate", { exact: true })).toBeVisible();
  await expect(page.getByText("Most popular collection", { exact: true })).toBeVisible();
  await expect(page.getByText("Top traffic source", { exact: true })).toBeVisible();
  const chartPoint = page.locator(".analytics-trend-point").first();
  await expect(chartPoint).toBeVisible();
  await expect(page.locator(".analytics-trend")).toHaveAttribute("aria-label", /page views and sessions/);
  await chartPoint.focus();
  await expect(page.locator(".analytics-trend-readout")).toContainText("page view");
  await expect(page.locator(".analytics-trend-readout")).toContainText("session");
  await page.getByText("View daily values as a table").click();
  await expect(page.getByRole("table", { name: "Daily recorded page views and sessions" })).toBeVisible();
  await page.goto("/admin/analytics/engagement");
  await expect(page.getByRole("heading", { name: "Recent protection interactions" })).toBeVisible();
  await expect(page.getByRole("row", { name: /context menu.*A Synthetic Test Poem/ })).toBeVisible();
  await page.goto("/admin/analytics/sessions?range=all");
  await page.getByLabel("Session or visitor reference").fill("E2ECHARTS01");
  await page.getByLabel("Source", { exact: true }).fill("direct");
  await page.getByRole("button", { name: "Filter sessions" }).click();
  await expect(page.getByRole("link", { name: "E2ECHARTS01" })).toBeVisible();
  await expect(page.getByText("1 matching sessions")).toBeVisible();
  await page.goto("/admin/analytics/retention");
  await expect(page.getByRole("heading", { name: "Weekly return cohorts" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "1 (100%)" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Not mature" }).last()).toBeVisible();
  await page.goto("/admin/analytics/reports");
  await expect(page.getByRole("link", { name: "Poem report · XLSX" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Poem report · PDF" })).toBeVisible();
  const xlsx = await page.request.get("/api/admin/analytics/export?dataset=poems&format=xlsx&range=30d");
  expect(xlsx.status()).toBe(200);
  expect(xlsx.headers()["content-type"]).toContain("spreadsheetml.sheet");
  expect((await xlsx.body()).subarray(0, 2).toString()).toBe("PK");
  const pdf = await page.request.get("/api/admin/analytics/export?dataset=poems&format=pdf&range=30d");
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await page.goto("/admin/analytics/visitors");
  await expect(page.locator(".admin-header h1")).toHaveText("All visitors");
  await page.goto("/admin/analytics/sources");
  const campaignName = `CI campaign ${projectName}`;
  await page.getByLabel("Campaign name").fill(campaignName);
  await page.getByLabel("Internal destination").fill("/poems/test-poem-synthetic");
  await page.getByRole("button", { name: "Save campaign" }).click();
  await expect(page.getByRole("status")).toContainText("Campaign saved");
  await page.reload();
  await expect(page.getByText(campaignName, { exact: true })).toBeVisible();
  await page.goto("/admin/analytics/settings");
  await expect(page.getByLabel("Detailed activity retention (days)")).toBeVisible();
  // Only one browser project mutates the shared isolated CI database. The other
  // engines still verify that the setting control renders without racing its value.
  if (test.info().project.name === "chromium") {
    await page.getByLabel("Detailed activity retention (days)").fill("120");
    await page.getByRole("button", { name: "Save retention" }).click();
    await expect(page.getByRole("status")).toContainText("Saved");
    await page.reload();
    await expect(page.getByText(/current detailed-record policy is 120 days/i)).toBeVisible();
  }
  const navIconWidths = await page.locator(".admin-sidebar .side-nav svg").evaluateAll((nodes) => nodes.map((node) => (node as SVGElement).getBoundingClientRect().width));
  expect(navIconWidths.every((width) => width <= 24)).toBe(true);
  await mkdir("artifacts/visual", { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: `artifacts/visual/${test.info().project.name}-admin-1440.png`, fullPage: true });
  await expect(page.locator(".admin-sidebar")).toBeVisible();
  await expect(page.locator(".mobile-admin-nav")).toBeHidden();
  for (const width of [375, 390, 430, 768, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: width >= 1280 ? 900 : 820 });
    if (width === 390) await page.screenshot({ path: `artifacts/visual/${test.info().project.name}-admin-390.png`, fullPage: true });
    const size = await page.evaluate(() => {
      const viewport = document.documentElement.clientWidth;
      const scroll = document.documentElement.scrollWidth;
      const offenders = Array.from(document.querySelectorAll<HTMLElement>("body *")).map((element) => ({ element, rect: element.getBoundingClientRect() })).filter(({ rect }) => rect.right > viewport + 1 || rect.left < -1).slice(0, 10).map(({ element, rect }) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 60)} [${Math.round(rect.left)},${Math.round(rect.right)}]`);
      return { viewport, scroll, offenders };
    });
    expect(size.scroll, `admin horizontal overflow at ${width}px: ${size.offenders.join("; ")}`).toBeLessThanOrEqual(size.viewport + 1);
    if (width < 640) { await expect(page.locator(".admin-sidebar")).toBeHidden(); await expect(page.locator(".mobile-admin-nav")).toBeVisible(); }
    if (width >= 1280) { await expect(page.locator(".admin-sidebar")).toBeVisible(); await expect(page.locator(".mobile-admin-nav")).toBeHidden(); }
  }
  await page.goto("/admin/collections");
  await page.getByLabel("Name", { exact: true }).fill(collectionName);
  await page.getByLabel("Web address").fill(collectionSlug);
  await page.getByLabel("Description").fill("A synthetic collection used in CI.");
  await page.getByRole("button", { name: "Create collection" }).click();
  await expect(page.getByRole("heading", { name: collectionName })).toBeVisible();
  await page.goto("/admin/poems/new");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: `artifacts/visual/${test.info().project.name}-writing-1440.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `artifacts/visual/${test.info().project.name}-writing-390.png`, fullPage: true });
  await page.getByLabel("Title").fill(draftTitle);
  await page.getByLabel("Web address").fill(draftSlug);
  await page.getByLabel("Language").selectOption("pa");
  const editor = page.locator(".writing-studio-content");
  await editor.fill("ਸਤ ਸ੍ਰੀ ਅਕਾਲ\n\nਇਹ ਸਿਰਫ਼ ਟੈਸਟ ਹੈ");
  await expect(page.locator(".writing-status")).toContainText("7 words");
  await expect(page.locator(".writing-status")).toContainText("2 stanzas");
  await page.getByRole("button", { name: "Find and replace" }).click();
  await page.getByLabel("Find in writing").fill("ਸਤ ਸ੍ਰੀ ਅਕਾਲ");
  await page.getByLabel("Replace writing text").fill("ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਜੀ");
  await page.getByRole("button", { name: "Find next" }).click();
  await expect(page.locator(".writing-find-panel p")).toContainText("1 match");
  await page.getByRole("button", { name: "Replace", exact: true }).click();
  await expect(editor).toContainText("ਸਤ ਸ੍ਰੀ ਅਕਾਲ ਜੀ");
  await page.getByRole("button", { name: "Close" }).click();
  await editor.press("Control+End");
  await page.getByLabel("Paragraph style").selectOption("6");
  await expect(editor.locator("h6")).toHaveCount(1);
  await editor.press("Shift+Home");
  await page.getByRole("button", { name: "Superscript" }).click();
  await expect(editor.locator("h6 sup")).toContainText("ਇਹ ਸਿਰਫ਼ ਟੈਸਟ ਹੈ");
  await page.getByRole("button", { name: "Superscript" }).click();
  await page.getByRole("button", { name: "Subscript" }).click();
  await expect(editor.locator("h6 sub")).toContainText("ਇਹ ਸਿਰਫ਼ ਟੈਸਟ ਹੈ");
  await page.getByRole("button", { name: "Subscript" }).click();
  await editor.press("Control+End");
  await editor.press("Enter");
  await editor.pressSequentially("words by simran");
  await editor.press("Shift+Home");
  await page.getByRole("button", { name: "Uppercase" }).click();
  await expect(editor).toContainText("WORDS BY SIMRAN");
  await page.getByText("Document outline", { exact: false }).click();
  await expect(page.locator(".writing-outline button").first()).toContainText("ਇਹ ਸਿਰਫ਼ ਟੈਸਟ ਹੈ");
  await page.locator(".writing-outline button").first().click();
  await editor.press("Control+a");
  await editor.press("Control+b");
  await expect.poll(() => editor.locator("strong").count()).toBeGreaterThan(0);
  await page.getByLabel(collectionName).check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/admin\/poems\/[^/]+$/);
  await expect(page.locator(".admin-page-title h2")).toHaveText(draftTitle);
  await expect(page.getByRole("link", { name: "View public page" })).toHaveCount(0);
  await expect(page.getByText("draft", { exact: true }).first()).toBeVisible();
  const draftUrl = page.url();
  const poemId = draftUrl.split("/").at(-1);
  const textExport = await page.request.get(`/api/admin/exports/poem?id=${poemId}&format=txt`);
  expect(textExport.status()).toBe(200);
  expect(textExport.headers()["cache-control"]).toContain("no-store");
  expect(await textExport.text()).toContain("ਸਤ ਸ੍ਰੀ ਅਕਾਲ");
  const jsonExport = await page.request.get(`/api/admin/exports/poem?id=${poemId}&format=json`);
  expect(jsonExport.status()).toBe(200);
  const exportRecord = await jsonExport.json() as { revisionSha256: string; content: string; contentJson: { type?: string } | null; status: string };
  expect(exportRecord.revisionSha256).toMatch(/^[a-f0-9]{64}$/);
  expect(exportRecord.content).toContain("ਸਤ ਸ੍ਰੀ ਅਕਾਲ");
  expect(exportRecord.contentJson?.type).toBe("doc");
  expect(exportRecord.status).toBe("DRAFT");
  await page.goto(`/admin/poems/${poemId}/edit`);
  await page.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.locator(".admin-page-title .eyebrow")).toContainText("published");
  await page.goto(`/collections/${collectionSlug}`);
  await expect(page.getByRole("heading", { name: collectionName })).toBeVisible();
  await expect(page.getByRole("link", { name: draftTitle })).toBeVisible();
  await page.goto(`/poems/${draftSlug}`);
  await expect(page.locator(".poem-text strong").first()).toContainText("ਸਤ ਸ੍ਰੀ ਅਕਾਲ");
  await expect(page.locator(".poem-text h6").first()).toContainText("ਇਹ ਸਿਰਫ਼ ਟੈਸਟ ਹੈ");
  await page.goto("/admin/collections");
  const collectionRow = page.locator(".collection-admin-row").filter({ has: page.getByRole("heading", { name: collectionName }) });
  await collectionRow.getByRole("button", { name: "Hide" }).click();
  await expect(collectionRow.getByRole("button", { name: "Show" })).toBeVisible();
  const hiddenCollectionResponse = await page.goto(`/collections/${collectionSlug}`);
  expect(hiddenCollectionResponse?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "That page is not here." })).toBeVisible();
  expect(appErrors).toEqual([]);
});
