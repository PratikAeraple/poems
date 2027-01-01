import { writeFile } from "node:fs/promises";
import { Prisma } from "@prisma/client";
import { db } from "../src/lib/db";
import { analyticsDetailRetentionDays, analyticsInactivityCutoff, analyticsRetentionCutoff } from "../src/lib/analytics-retention";
import { archiveExpiredAnalytics } from "../src/lib/analytics-aggregates";

const heartbeatPath = process.env.POEMS_SCHEDULER_HEARTBEAT ?? "/tmp/poems-scheduler-heartbeat";
const intervalMs = 30_000;
let running = true;

process.on("SIGTERM", () => { running = false; });
process.on("SIGINT", () => { running = false; });

async function publishDue() {
  const now = new Date();
  const result = await db.poem.updateMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: now } },
    data: { status: "PUBLISHED", publishedAt: now, scheduledAt: null },
  });
  await writeFile(heartbeatPath, `${now.toISOString()}\n`, { mode: 0o600 });
  if (result.count) console.info(`Scheduled publications released: ${result.count}`);
}

let lastAnalyticsRetentionPolicy = "";
let lastReaderCleanupDay = "";
async function maintainReaderAccountArtifacts() {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (day === lastReaderCleanupDay) return;
  const oldToken = new Date(now.getTime() - 24 * 60 * 60_000);
  const oldSession = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
  await db.$transaction(async (tx) => {
    await tx.readerSession.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: oldSession } }] } });
    await tx.readerToken.deleteMany({ where: { OR: [{ expiresAt: { lt: oldToken } }, { usedAt: { lt: oldToken } }] } });
    await tx.readerAuthAttempt.deleteMany({ where: { updatedAt: { lt: oldToken } } });
    await tx.reader.deleteMany({ where: { verifiedAt: null, createdAt: { lt: oldToken } } });
  });
  lastReaderCleanupDay = day;
}
async function maintainAnalyticsRetention() {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const withdrawnTombstoneCutoff = new Date(now.getTime() - 24 * 60 * 60_000);
  const setting = await db.analyticsSetting.findUnique({ where: { key: "detail_retention_days" }, select: { value: true } });
  const retentionDays = analyticsDetailRetentionDays(setting?.value);
  const policy = `${day}:${retentionDays}`;
  if (policy === lastAnalyticsRetentionPolicy) {
    await db.analyticsVisitor.deleteMany({ where: { withdrawnAt: { lt: withdrawnTombstoneCutoff } } });
    return;
  }
  const cutoff = analyticsRetentionCutoff(now, retentionDays);
  const inactiveBefore = analyticsInactivityCutoff(now);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw<{ lock: string }[]>(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended('poems-analytics-retention-v1', 0))::text AS lock`);
    await archiveExpiredAnalytics(tx, cutoff);
    await tx.analyticsSession.updateMany({ where: { endedAt: null, lastActiveAt: { lt: inactiveBefore } }, data: { endedAt: inactiveBefore } });
    await tx.analyticsSession.deleteMany({ where: { lastActiveAt: { lt: cutoff } } });
    await tx.analyticsVisitor.deleteMany({ where: { withdrawnAt: { lt: withdrawnTombstoneCutoff } } });
    await tx.analyticsVisitor.deleteMany({ where: { lastSeenAt: { lt: cutoff } } });
    await tx.adminNotification.deleteMany({ where: { readAt: { lt: new Date(now.getTime() - 90 * 24 * 60 * 60_000) } } });
  });
  lastAnalyticsRetentionPolicy = policy;
}

async function main() {
  const once = process.argv.includes("--once");
  try {
    do {
      await publishDue();
      await maintainAnalyticsRetention();
      await maintainReaderAccountArtifacts();
      if (once) break;
      await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
    } while (running);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  const kind = error instanceof Error ? error.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "Error" : "Unknown";
  console.error(`Scheduled publication worker failed error_type=${kind}`);
  process.exitCode = 1;
});
