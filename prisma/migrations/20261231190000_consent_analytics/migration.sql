-- CreateTable
CREATE TABLE "AnalyticsVisitor" (
    "id" TEXT NOT NULL,
    "reference" VARCHAR(12) NOT NULL,
    "consentedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "countryCode" VARCHAR(2),
    "timezone" VARCHAR(80),
    "deviceType" VARCHAR(20),
    "browser" VARCHAR(80),
    "operatingSystem" VARCHAR(80),
    "screenWidth" INTEGER,
    "screenHeight" INTEGER,
    "viewportWidth" INTEGER,
    "viewportHeight" INTEGER,
    "colourScheme" VARCHAR(10),
    "withdrawnAt" TIMESTAMPTZ(3),

    CONSTRAINT "AnalyticsVisitor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsSession" (
    "id" TEXT NOT NULL,
    "reference" VARCHAR(12) NOT NULL,
    "visitorId" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMPTZ(3),
    "entryPath" VARCHAR(512) NOT NULL,
    "exitPath" VARCHAR(512) NOT NULL,
    "referrerDomain" VARCHAR(255),
    "source" VARCHAR(80) NOT NULL DEFAULT 'direct',
    "medium" VARCHAR(80),
    "campaign" VARCHAR(120),
    "activeSeconds" INTEGER NOT NULL DEFAULT 0,
    "pageViews" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AnalyticsSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsPageView" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "path" VARCHAR(512) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "category" VARCHAR(24) NOT NULL,
    "poemId" TEXT,
    "arrivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activeSeconds" INTEGER NOT NULL DEFAULT 0,
    "elapsedSeconds" INTEGER NOT NULL DEFAULT 0,
    "maxScrollPercent" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AnalyticsPageView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "pageViewId" TEXT,
    "poemId" TEXT,
    "type" VARCHAR(32) NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsCampaign" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "source" VARCHAR(80) NOT NULL,
    "medium" VARCHAR(80) NOT NULL,
    "campaign" VARCHAR(120) NOT NULL,
    "targetPath" VARCHAR(512) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,

    CONSTRAINT "AnalyticsCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsSetting" (
    "key" VARCHAR(64) NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AnalyticsSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsVisitor_reference_key" ON "AnalyticsVisitor"("reference");

-- CreateIndex
CREATE INDEX "AnalyticsVisitor_lastSeenAt_idx" ON "AnalyticsVisitor"("lastSeenAt");

-- CreateIndex
CREATE INDEX "AnalyticsVisitor_countryCode_lastSeenAt_idx" ON "AnalyticsVisitor"("countryCode", "lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsSession_reference_key" ON "AnalyticsSession"("reference");

-- CreateIndex
CREATE INDEX "AnalyticsSession_visitorId_startedAt_idx" ON "AnalyticsSession"("visitorId", "startedAt");

-- CreateIndex
CREATE INDEX "AnalyticsSession_lastActiveAt_idx" ON "AnalyticsSession"("lastActiveAt");

-- CreateIndex
CREATE INDEX "AnalyticsSession_startedAt_idx" ON "AnalyticsSession"("startedAt");

-- CreateIndex
CREATE INDEX "AnalyticsSession_source_startedAt_idx" ON "AnalyticsSession"("source", "startedAt");

-- CreateIndex
CREATE INDEX "AnalyticsPageView_sessionId_arrivedAt_idx" ON "AnalyticsPageView"("sessionId", "arrivedAt");

-- CreateIndex
CREATE INDEX "AnalyticsPageView_path_arrivedAt_idx" ON "AnalyticsPageView"("path", "arrivedAt");

-- CreateIndex
CREATE INDEX "AnalyticsPageView_poemId_arrivedAt_idx" ON "AnalyticsPageView"("poemId", "arrivedAt");

-- CreateIndex
CREATE INDEX "AnalyticsPageView_arrivedAt_idx" ON "AnalyticsPageView"("arrivedAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_type_occurredAt_idx" ON "AnalyticsEvent"("type", "occurredAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_poemId_type_occurredAt_idx" ON "AnalyticsEvent"("poemId", "type", "occurredAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_visitorId_occurredAt_idx" ON "AnalyticsEvent"("visitorId", "occurredAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_sessionId_occurredAt_idx" ON "AnalyticsEvent"("sessionId", "occurredAt");

-- Scroll milestones are idempotent within a page view.
CREATE UNIQUE INDEX "AnalyticsEvent_pageViewId_type_key" ON "AnalyticsEvent"("pageViewId", "type");

-- CreateIndex
CREATE INDEX "AnalyticsCampaign_createdAt_idx" ON "AnalyticsCampaign"("createdAt");

-- AddForeignKey
ALTER TABLE "AnalyticsSession" ADD CONSTRAINT "AnalyticsSession_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "AnalyticsVisitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsPageView" ADD CONSTRAINT "AnalyticsPageView_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AnalyticsSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "AnalyticsVisitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AnalyticsSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_pageViewId_fkey" FOREIGN KEY ("pageViewId") REFERENCES "AnalyticsPageView"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsCampaign" ADD CONSTRAINT "AnalyticsCampaign_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
