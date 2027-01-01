-- Private contact inbox. No network or device details beyond a random browser
-- throttle-token digest are retained with these messages.
CREATE TYPE "PrivateMessageStatus" AS ENUM ('UNREAD', 'READ', 'ARCHIVED', 'SPAM');
CREATE TABLE "PrivateMessage" (
  "id" TEXT NOT NULL,
  "displayName" VARCHAR(80) NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "subject" VARCHAR(180) NOT NULL,
  "body" TEXT NOT NULL,
  "status" "PrivateMessageStatus" NOT NULL DEFAULT 'UNREAD',
  "submitterHash" CHAR(64) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "readAt" TIMESTAMPTZ(3),
  "archivedAt" TIMESTAMPTZ(3),
  CONSTRAINT "PrivateMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PrivateMessage_status_createdAt_idx" ON "PrivateMessage"("status", "createdAt");
CREATE INDEX "PrivateMessage_submitterHash_createdAt_idx" ON "PrivateMessage"("submitterHash", "createdAt");
