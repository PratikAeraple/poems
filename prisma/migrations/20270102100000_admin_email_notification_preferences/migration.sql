ALTER TABLE "Admin" ADD COLUMN "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "AdminNotification"
  ADD COLUMN "emailSentAt" TIMESTAMPTZ(3),
  ADD COLUMN "emailAttemptCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "emailLastAttemptAt" TIMESTAMPTZ(3),
  ADD COLUMN "emailErrorType" VARCHAR(40);

CREATE INDEX "AdminNotification_emailSentAt_emailLastAttemptAt_createdAt_idx"
  ON "AdminNotification"("emailSentAt", "emailLastAttemptAt", "createdAt");
