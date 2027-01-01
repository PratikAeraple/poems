CREATE TABLE "SchedulerRun" (
    "id" TEXT NOT NULL,
    "task" VARCHAR(40) NOT NULL,
    "outcome" VARCHAR(12) NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL,
    "finishedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "affectedCount" INTEGER,
    "errorType" VARCHAR(40),
    CONSTRAINT "SchedulerRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SchedulerRun_finishedAt_idx" ON "SchedulerRun"("finishedAt");
CREATE INDEX "SchedulerRun_task_finishedAt_idx" ON "SchedulerRun"("task", "finishedAt");

ALTER TABLE "SchedulerRun" ADD CONSTRAINT "SchedulerRun_outcome_check"
  CHECK ("outcome" IN ('success', 'failed'));
