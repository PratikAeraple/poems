import assert from "node:assert/strict";
import { db } from "../src/lib/db";

async function main() {
  if (process.env.POEMS_TEST_MODE !== "1") throw new Error("Refusing to inspect synthetic archive fixtures outside test mode");
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (url.pathname !== "/poems_test" || !["localhost", "127.0.0.1", "db"].includes(url.hostname)) throw new Error("Refusing to inspect a non-test database");
  const old = new Date(Date.now() - 100 * 24 * 60 * 60_000);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(old);
  const date = `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-${parts.find((part) => part.type === "day")?.value}`;
  const day = new Date(`${date}T00:00:00.000Z`);
  const poem = await db.poem.findUniqueOrThrow({ where: { slug: "test-poem-synthetic" }, select: { id: true, slug: true } });
  const page = await db.analyticsDailyAggregate.findUnique({ where: { day_kind_dimensionKey: { day, kind: "page", dimensionKey: `/poems/${poem.slug}` } } });
  const poemViews = await db.analyticsDailyAggregate.findUnique({ where: { day_kind_dimensionKey: { day, kind: "poem", dimensionKey: poem.id } } });
  const completion = await db.analyticsDailyAggregate.findUnique({ where: { day_kind_dimensionKey: { day, kind: "completion", dimensionKey: poem.id } } });
  const source = await db.analyticsDailyAggregate.findUnique({ where: { day_kind_dimensionKey: { day, kind: "source", dimensionKey: "e2e-archive-source" } } });
  assert.equal(page?.count, BigInt(2));
  assert.equal(page?.activeSeconds, BigInt(60));
  assert.equal(poemViews?.count, BigInt(2));
  assert.equal(completion?.count, BigInt(1));
  assert.equal(source?.count, BigInt(2));
  assert.equal(await db.analyticsSession.findUnique({ where: { id: "e2e-analytics-retention-session" } }), null);
  assert.equal(await db.analyticsSession.findUnique({ where: { id: "e2e-analytics-retention-session2" } }), null);
  assert.equal(await db.analyticsVisitor.findUnique({ where: { id: "e2e-analytics-retention-fixture" } }), null);
  console.log("Synthetic expired analytics was aggregated; visitor and session detail was removed.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Synthetic analytics archive assertion failed");
  process.exitCode = 1;
}).finally(async () => db.$disconnect());
