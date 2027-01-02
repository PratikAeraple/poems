import { writeFile } from "node:fs/promises";
import { Prisma } from "@prisma/client";
import { db } from "../src/lib/db";
import { analyticsDetailRetentionDays, analyticsInactivityCutoff, analyticsRetentionCutoff } from "../src/lib/analytics-retention";
import { archiveExpiredAnalytics } from "../src/lib/analytics-aggregates";
import { schedulerFailureNotice } from "../src/lib/scheduler-notice";
import { closedPrivacyRequestCutoff } from "../src/lib/privacy-request-retention";
import { readerEmailConfigured, sendReaderEmail } from "../src/lib/reader-mail";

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
  return result.count;
}

let lastAnalyticsRetentionPolicy = "";
let lastReaderCleanupDay = "";
let lastPrivacyRequestCleanupDay = "";
let lastAdminNotificationEmailCheck = 0;
async function maintainReaderAccountArtifacts() {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (day === lastReaderCleanupDay) return false;
  const oldToken = new Date(now.getTime() - 24 * 60 * 60_000);
  const oldSession = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
  await db.$transaction(async (tx) => {
    await tx.readerSession.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: oldSession } }] } });
    await tx.readerToken.deleteMany({ where: { OR: [{ expiresAt: { lt: oldToken } }, { usedAt: { lt: oldToken } }] } });
    await tx.readerAuthAttempt.deleteMany({ where: { updatedAt: { lt: oldToken } } });
    await tx.reader.deleteMany({ where: { verifiedAt: null, createdAt: { lt: oldToken } } });
  });
  lastReaderCleanupDay = day;
  return true;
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
    return false;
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
    await tx.schedulerRun.deleteMany({ where: { finishedAt: { lt: new Date(now.getTime() - 90 * 24 * 60 * 60_000) } } });
  });
  lastAnalyticsRetentionPolicy = policy;
  return true;
}

async function maintainClosedPrivacyRequests() {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (day === lastPrivacyRequestCleanupDay) return false;
  const removed = await db.privacyRequest.deleteMany({
    where: { status: { in: ["COMPLETED", "DECLINED"] }, updatedAt: { lt: closedPrivacyRequestCutoff(now) } },
  });
  lastPrivacyRequestCleanupDay = day;
  return removed.count > 0;
}

async function sendQueuedAdminNotificationEmails() {
  if (!readerEmailConfigured() || Date.now() - lastAdminNotificationEmailCheck < 60_000) return 0;
  lastAdminNotificationEmailCheck = Date.now();
  let sent = 0;
  for (let batch = 0; batch < 10; batch += 1) {
    const attempt = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('poems-admin-notification-email-v1', 0))::text`;
      const now = new Date();
      const notice = await tx.adminNotification.findFirst({
        where: {
          emailSentAt: null,
          emailAttemptCount: { lt: 3 },
          createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60_000) },
          OR: [{ emailLastAttemptAt: null }, { emailLastAttemptAt: { lt: new Date(now.getTime() - 10 * 60_000) } }],
          admin: { isActive: true, emailNotificationsEnabled: true },
        },
        orderBy: { createdAt: "asc" },
        select: { id: true, title: true, adminId: true, admin: { select: { email: true } } },
      });
      if (!notice) return null;
      await tx.adminNotification.update({ where: { id: notice.id }, data: { emailAttemptCount: { increment: 1 }, emailLastAttemptAt: now, emailErrorType: null } });
      return notice;
    });
    if (!attempt) break;
    const attemptedAt = new Date();
    try {
      const configuredBase = process.env.PUBLIC_BASE_URL ?? "https://poems.brutehack.com";
      const base = new URL(configuredBase);
      if (base.protocol !== "https:" || base.username || base.password) throw new Error("Unsafe public URL configuration");
      const title = attempt.title.replace(/[\r\n]+/g, " ").slice(0, 180);
      await sendReaderEmail(attempt.admin.email, "Words by Simran administrator notification", `${title}\n\nOpen the administrator dashboard: ${base.origin}/admin\n\nThis notice contains no reader message or submission details.`);
      await db.adminNotification.update({ where: { id: attempt.id }, data: { emailSentAt: new Date(), emailErrorType: null } });
      sent += 1;
    } catch (error) {
      await db.adminNotification.update({ where: { id: attempt.id }, data: { emailErrorType: errorClass(error) } }).catch(() => undefined);
      await recordRun("admin_notification_email", attemptedAt, "failed", null, errorClass(error));
    }
  }
  return sent;
}

function errorClass(error: unknown) {
  return error instanceof Error ? error.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "Error" : "Unknown";
}

async function recordRun(task: string, startedAt: Date, outcome: "success" | "failed", affectedCount: number | null, errorType: string | null = null) {
  try {
    await db.schedulerRun.create({ data: { task, startedAt, outcome, affectedCount, errorType } });
    if (outcome === "failed") {
      const notice = schedulerFailureNotice(task, startedAt);
      if (notice) {
        const admins = await db.admin.findMany({ where: { isActive: true }, select: { id: true } });
        if (admins.length) await db.adminNotification.createMany({ data: admins.map(({ id }) => ({ adminId: id, ...notice })), skipDuplicates: true });
      }
    }
  } catch (error) {
    console.error(`Scheduler run status could not be recorded task=${task} error_type=${errorClass(error)}`);
  }
}

async function runTracked(task: string, operation: () => Promise<number | boolean>, recordNoop: boolean) {
  const startedAt = new Date();
  try {
    const result = await operation();
    const affectedCount = typeof result === "number" ? result : null;
    if (recordNoop || (typeof result === "number" && result > 0) || result === true) {
      await recordRun(task, startedAt, "success", affectedCount);
    }
  } catch (error) {
    await recordRun(task, startedAt, "failed", null, errorClass(error));
    throw error;
  }
}

async function main() {
  const once = process.argv.includes("--once");
  try {
    do {
      await runTracked("scheduled_publish", publishDue, false);
      await runTracked("analytics_retention", maintainAnalyticsRetention, false);
      await runTracked("reader_cleanup", maintainReaderAccountArtifacts, false);
      await runTracked("privacy_request_cleanup", maintainClosedPrivacyRequests, false);
      await runTracked("admin_notification_email", sendQueuedAdminNotificationEmails, false);
      if (once) break;
      await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
    } while (running);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`Scheduled publication worker failed error_type=${errorClass(error)}`);
  process.exitCode = 1;
});
