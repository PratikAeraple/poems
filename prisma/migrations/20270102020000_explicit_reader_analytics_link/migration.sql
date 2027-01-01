ALTER TABLE "AnalyticsVisitor" ADD COLUMN "readerId" TEXT;

CREATE INDEX "AnalyticsVisitor_readerId_lastSeenAt_idx" ON "AnalyticsVisitor"("readerId", "lastSeenAt");

ALTER TABLE "AnalyticsVisitor" ADD CONSTRAINT "AnalyticsVisitor_readerId_fkey"
  FOREIGN KEY ("readerId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;
