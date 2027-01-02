import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import * as OTPAuth from "otpauth";
import { db } from "../src/lib/db";
import { encryptSecret } from "../src/lib/crypto";

async function main() {
  if (process.env.POEMS_TEST_MODE !== "1") throw new Error("Refusing to seed unless POEMS_TEST_MODE=1");
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (url.pathname !== "/poems_test" || !["localhost", "127.0.0.1", "db"].includes(url.hostname)) throw new Error("Refusing to seed a non-test database");
  const secret = OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP");
  const admin = await db.admin.upsert({ where: { email: "test-owner@example.invalid" }, update: {}, create: { email: "test-owner@example.invalid", displayName: "Test Owner", passwordHash: await argon2.hash("not-a-production-password-123", { type: argon2.argon2id }), totpSecretCipher: encryptSecret(secret.base32) } });
  await db.reader.upsert({ where: { email: "reader-test@example.invalid" }, update: { displayName: "Synthetic Reader", verifiedAt: new Date(), disabledAt: null }, create: { email: "reader-test@example.invalid", displayName: "Synthetic Reader", passwordHash: await argon2.hash("test-reader-password-123!", { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }), verifiedAt: new Date() } });
  await db.reader.upsert({ where: { email: "reader-other@example.invalid" }, update: { displayName: "Other Synthetic Reader", verifiedAt: new Date(), disabledAt: null }, create: { email: "reader-other@example.invalid", displayName: "Other Synthetic Reader", passwordHash: await argon2.hash("test-reader-password-123!", { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }), verifiedAt: new Date() } });
  const poem = await db.poem.upsert({ where: { slug: "test-poem-synthetic" }, update: { featured: true }, create: { title: "A Synthetic Test Poem", slug: "test-poem-synthetic", content: "Only a fixture,\nfor the automated test.\n\nNot written for production.", status: "PUBLISHED", visibility: "PUBLIC", publishedAt: new Date(), language: "en", writingType: "poem", featured: true } });
  const comparisonInstant = new Date(Date.now() - 45 * 24 * 60 * 60_000);
  const comparisonParts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(comparisonInstant);
  const comparisonDate = `${comparisonParts.find((part) => part.type === "year")?.value}-${comparisonParts.find((part) => part.type === "month")?.value}-${comparisonParts.find((part) => part.type === "day")?.value}`;
  const comparisonDay = new Date(`${comparisonDate}T00:00:00.000Z`);
  for (const aggregate of [
    { kind: "source", dimensionKey: "direct", count: 2, activeSeconds: 120 },
    { kind: "page", dimensionKey: "/poems/test-poem-synthetic", count: 4, activeSeconds: 160 },
    { kind: "poem", dimensionKey: poem.id, count: 3, activeSeconds: 120 },
    { kind: "completion", dimensionKey: poem.id, count: 2, activeSeconds: 0 },
  ]) {
    await db.analyticsDailyAggregate.upsert({
      where: { day_kind_dimensionKey: { day: comparisonDay, kind: aggregate.kind, dimensionKey: aggregate.dimensionKey } },
      update: { count: BigInt(aggregate.count), activeSeconds: BigInt(aggregate.activeSeconds) },
      create: { day: comparisonDay, kind: aggregate.kind, dimensionKey: aggregate.dimensionKey, count: BigInt(aggregate.count), activeSeconds: BigInt(aggregate.activeSeconds) },
    });
  }
  const category = await db.category.upsert({ where: { slug: "synthetic-test-category" }, update: { isVisible: true }, create: { title: "Synthetic Test Category", slug: "synthetic-test-category", description: "An isolated browser fixture." } });
  const categoryCollection = await db.collection.upsert({ where: { slug: category.slug }, update: { isVisible: category.isVisible }, create: { title: category.title, slug: category.slug, description: category.description, isVisible: category.isVisible, sortOrder: 20 } });
  const tag = await db.tag.upsert({ where: { slug: "synthetic-test-tag" }, update: {}, create: { title: "Synthetic Test Tag", slug: "synthetic-test-tag" } });
  await db.poemCategory.upsert({ where: { poemId_categoryId: { poemId: poem.id, categoryId: category.id } }, update: {}, create: { poemId: poem.id, categoryId: category.id } });
  await db.poemCollection.upsert({ where: { poemId_collectionId: { poemId: poem.id, collectionId: categoryCollection.id } }, update: {}, create: { poemId: poem.id, collectionId: categoryCollection.id, sortOrder: 1 } });
  await db.poemTag.upsert({ where: { poemId_tagId: { poemId: poem.id, tagId: tag.id } }, update: {}, create: { poemId: poem.id, tagId: tag.id } });
  const collection = await db.collection.upsert({ where: { slug: "synthetic-test-collection" }, update: { isVisible: true, description: "A collection for isolated browser checks." }, create: { title: "A Synthetic Test Collection", slug: "synthetic-test-collection", description: "A collection for isolated browser checks.", isVisible: true } });
  await db.poemCollection.upsert({ where: { poemId_collectionId: { poemId: poem.id, collectionId: collection.id } }, update: { sortOrder: 0 }, create: { poemId: poem.id, collectionId: collection.id, sortOrder: 0 } });
  for (const project of ["chromium", "firefox", "webkit"]) {
    const slug = `test-poem-protection-${project}`;
    await db.poem.upsert({ where: { slug }, update: { protectionOverride: Prisma.DbNull }, create: { title: `Synthetic protection fixture ${project}`, slug, content: "This synthetic poem checks its own protection override.", status: "PUBLISHED", visibility: "PUBLIC", publishedAt: new Date(), language: "en", writingType: "poem" } });
  }
  await db.poem.upsert({ where: { slug: "test-poem-scheduled" }, update: {}, create: { title: "A Due Scheduled Test Piece", slug: "test-poem-scheduled", content: "A synthetic scheduled test fixture.", status: "SCHEDULED", scheduledAt: new Date(Date.now() - 60_000), language: "en", writingType: "poem" } });
  await db.poem.upsert({ where: { slug: "test-poem-private-draft" }, update: { status: "DRAFT", visibility: "PRIVATE", publishedAt: null }, create: { title: "Private draft sitemap fixture", slug: "test-poem-private-draft", content: "This test-only private draft must never be indexed.", status: "DRAFT", visibility: "PRIVATE", language: "en", writingType: "poem" } });
  const old = new Date(Date.now() - 100 * 24 * 60 * 60_000);
  const visitorId = "e2e-analytics-retention-fixture";
  const sessionId = "e2e-analytics-retention-session";
  const pageViewId = "e2e-analytics-retention-page";
  await db.analyticsVisitor.upsert({ where: { id: visitorId }, update: { withdrawnAt: null, firstSeenAt: old, lastSeenAt: old }, create: { id: visitorId, reference: "E2ERETAIN01", firstSeenAt: old, lastSeenAt: old } });
  await db.analyticsSession.upsert({ where: { id: sessionId }, update: { startedAt: old, lastActiveAt: old, endedAt: old, activeSeconds: 42, pageViews: 1 }, create: { id: sessionId, reference: randomUUID().slice(0, 12).toUpperCase(), visitorId, startedAt: old, lastActiveAt: old, endedAt: old, entryPath: `/poems/${poem.slug}`, exitPath: `/poems/${poem.slug}`, source: "e2e-archive-source", activeSeconds: 42, pageViews: 1 } });
  await db.analyticsPageView.upsert({ where: { id: pageViewId }, update: { arrivedAt: old, lastActiveAt: old, activeSeconds: 42, maxScrollPercent: 100 }, create: { id: pageViewId, sessionId, path: `/poems/${poem.slug}`, title: poem.title, category: "poem", poemId: poem.id, arrivedAt: old, lastActiveAt: old, activeSeconds: 42, maxScrollPercent: 100 } });
  // A recent, isolated page-view record gives the overview chart a real synthetic
  // point for keyboard and screen-reader browser assertions.
  const chartNow = new Date();
  const chartVisitorId = "e2e-analytics-chart-visitor";
  const chartSessionId = "e2e-analytics-chart-session";
  const chartPageId = "e2e-analytics-chart-page";
  await db.analyticsVisitor.upsert({ where: { id: chartVisitorId }, update: { withdrawnAt: null, firstSeenAt: chartNow, lastSeenAt: chartNow }, create: { id: chartVisitorId, reference: "E2ECHART01", firstSeenAt: chartNow, lastSeenAt: chartNow } });
  await db.analyticsSession.upsert({ where: { id: chartSessionId }, update: { startedAt: chartNow, lastActiveAt: chartNow, endedAt: chartNow, pageViews: 1 }, create: { id: chartSessionId, reference: "E2ECHARTS01", visitorId: chartVisitorId, startedAt: chartNow, lastActiveAt: chartNow, endedAt: chartNow, entryPath: "/", exitPath: "/", source: "direct", pageViews: 1 } });
  await db.analyticsPageView.upsert({ where: { id: chartPageId }, update: { arrivedAt: chartNow, lastActiveAt: chartNow }, create: { id: chartPageId, sessionId: chartSessionId, path: "/", title: "Synthetic chart fixture", category: "page", arrivedAt: chartNow, lastActiveAt: chartNow } });
  await db.analyticsEvent.createMany({ data: [{ visitorId: chartVisitorId, sessionId: chartSessionId, pageViewId: chartPageId, poemId: poem.id, type: "blocked_context_menu", occurredAt: chartNow }], skipDuplicates: true });
  await db.analyticsEvent.createMany({ data: [{ visitorId, sessionId, pageViewId, poemId: poem.id, type: "scroll_100", occurredAt: old }], skipDuplicates: true });
  const secondSessionId = "e2e-analytics-retention-session2";
  await db.analyticsSession.upsert({ where: { id: secondSessionId }, update: { startedAt: old, lastActiveAt: old, endedAt: old, activeSeconds: 18, pageViews: 1 }, create: { id: secondSessionId, reference: randomUUID().slice(0, 12).toUpperCase(), visitorId, startedAt: old, lastActiveAt: old, endedAt: old, entryPath: `/poems/${poem.slug}`, exitPath: `/poems/${poem.slug}`, source: "e2e-archive-source", activeSeconds: 18, pageViews: 1 } });
  await db.analyticsPageView.upsert({ where: { id: "e2e-analytics-retention-page2" }, update: { arrivedAt: old, lastActiveAt: old, activeSeconds: 18, maxScrollPercent: 50 }, create: { id: "e2e-analytics-retention-page2", sessionId: secondSessionId, path: `/poems/${poem.slug}`, title: poem.title, category: "poem", poemId: poem.id, arrivedAt: old, lastActiveAt: old, activeSeconds: 18, maxScrollPercent: 50 } });
  const cohortFirstSeen = new Date(Date.now() - 15 * 24 * 60 * 60_000);
  const cohortReturn = new Date(cohortFirstSeen.getTime() + 5 * 24 * 60 * 60_000);
  const cohortVisitorId = "e2e-analytics-retention-cohort";
  await db.analyticsVisitor.upsert({ where: { id: cohortVisitorId }, update: { withdrawnAt: null, firstSeenAt: cohortFirstSeen, lastSeenAt: cohortReturn }, create: { id: cohortVisitorId, reference: "E2ECOHORT01", firstSeenAt: cohortFirstSeen, lastSeenAt: cohortReturn } });
  for (const [id, startedAt] of [["e2e-analytics-cohort-first", cohortFirstSeen], ["e2e-analytics-cohort-return", cohortReturn]] as const) {
    await db.analyticsSession.upsert({ where: { id }, update: { startedAt, lastActiveAt: startedAt, endedAt: startedAt, pageViews: 1 }, create: { id, reference: randomUUID().slice(0, 12).toUpperCase(), visitorId: cohortVisitorId, startedAt, lastActiveAt: startedAt, endedAt: startedAt, entryPath: "/", exitPath: "/", source: "direct", pageViews: 1 } });
  }
  console.log(`Synthetic fixtures are ready for ${admin.email}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Fixture setup failed");
  process.exitCode = 1;
}).finally(async () => db.$disconnect());
