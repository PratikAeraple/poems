import { Prisma } from "@prisma/client";

/** Copy counts from records that are about to expire into non-identifying daily rows. */
export async function archiveExpiredAnalytics(tx: Prisma.TransactionClient, cutoff: Date) {
  await tx.$executeRaw`INSERT INTO "AnalyticsDailyAggregate" ("day", "kind", "dimensionKey", "count", "activeSeconds")
    SELECT ("page"."arrivedAt" AT TIME ZONE 'America/Toronto')::date, 'page', "page"."path", COUNT(*)::bigint, COALESCE(SUM("page"."activeSeconds"), 0)::bigint
    FROM "AnalyticsPageView" AS "page" JOIN "AnalyticsSession" AS "session" ON "session"."id" = "page"."sessionId"
    WHERE "session"."lastActiveAt" < ${cutoff}
    GROUP BY 1, 3
    ON CONFLICT ("day", "kind", "dimensionKey") DO UPDATE SET "count" = "AnalyticsDailyAggregate"."count" + EXCLUDED."count", "activeSeconds" = "AnalyticsDailyAggregate"."activeSeconds" + EXCLUDED."activeSeconds"`;

  await tx.$executeRaw`INSERT INTO "AnalyticsDailyAggregate" ("day", "kind", "dimensionKey", "count", "activeSeconds")
    SELECT ("page"."arrivedAt" AT TIME ZONE 'America/Toronto')::date, 'poem', "page"."poemId", COUNT(*)::bigint, COALESCE(SUM("page"."activeSeconds"), 0)::bigint
    FROM "AnalyticsPageView" AS "page" JOIN "AnalyticsSession" AS "session" ON "session"."id" = "page"."sessionId"
    WHERE "session"."lastActiveAt" < ${cutoff} AND "page"."category" = 'poem' AND "page"."poemId" IS NOT NULL
    GROUP BY 1, 3
    ON CONFLICT ("day", "kind", "dimensionKey") DO UPDATE SET "count" = "AnalyticsDailyAggregate"."count" + EXCLUDED."count", "activeSeconds" = "AnalyticsDailyAggregate"."activeSeconds" + EXCLUDED."activeSeconds"`;

  await tx.$executeRaw`INSERT INTO "AnalyticsDailyAggregate" ("day", "kind", "dimensionKey", "count", "activeSeconds")
    SELECT ("session"."startedAt" AT TIME ZONE 'America/Toronto')::date, 'source', "session"."source", COUNT(*)::bigint, COALESCE(SUM("session"."activeSeconds"), 0)::bigint
    FROM "AnalyticsSession" AS "session"
    WHERE "session"."lastActiveAt" < ${cutoff}
    GROUP BY 1, 3
    ON CONFLICT ("day", "kind", "dimensionKey") DO UPDATE SET "count" = "AnalyticsDailyAggregate"."count" + EXCLUDED."count", "activeSeconds" = "AnalyticsDailyAggregate"."activeSeconds" + EXCLUDED."activeSeconds"`;

  await tx.$executeRaw`INSERT INTO "AnalyticsDailyAggregate" ("day", "kind", "dimensionKey", "count", "activeSeconds")
    SELECT ("event"."occurredAt" AT TIME ZONE 'America/Toronto')::date, 'completion', "event"."poemId", COUNT(*)::bigint, 0::bigint
    FROM "AnalyticsEvent" AS "event" JOIN "AnalyticsSession" AS "session" ON "session"."id" = "event"."sessionId"
    WHERE "session"."lastActiveAt" < ${cutoff} AND "event"."type" = 'scroll_100' AND "event"."poemId" IS NOT NULL
    GROUP BY 1, 3
    ON CONFLICT ("day", "kind", "dimensionKey") DO UPDATE SET "count" = "AnalyticsDailyAggregate"."count" + EXCLUDED."count"`;
}
