CREATE TABLE "AnalyticsDailyAggregate" (
  "day" DATE NOT NULL,
  "kind" VARCHAR(24) NOT NULL,
  "dimensionKey" VARCHAR(512) NOT NULL,
  "count" BIGINT NOT NULL DEFAULT 0,
  "activeSeconds" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "AnalyticsDailyAggregate_pkey" PRIMARY KEY ("day", "kind", "dimensionKey")
);

CREATE INDEX "AnalyticsDailyAggregate_kind_day_idx" ON "AnalyticsDailyAggregate" ("kind", "day");
