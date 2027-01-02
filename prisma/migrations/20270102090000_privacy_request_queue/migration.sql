CREATE TYPE "PrivacyRequestKind" AS ENUM ('ACCESS', 'CORRECTION', 'DELETION');
CREATE TYPE "PrivacyRequestStatus" AS ENUM ('RECEIVED', 'IDENTITY_CHECK', 'IDENTITY_VERIFIED', 'COMPLETED', 'DECLINED');

CREATE TABLE "PrivacyRequest" (
  "id" TEXT NOT NULL,
  "displayName" VARCHAR(80) NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "kind" "PrivacyRequestKind" NOT NULL,
  "details" VARCHAR(1000) NOT NULL,
  "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'RECEIVED',
  "submitterHash" CHAR(64) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "PrivacyRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PrivacyRequest_status_createdAt_idx" ON "PrivacyRequest"("status", "createdAt");
CREATE INDEX "PrivacyRequest_submitterHash_createdAt_idx" ON "PrivacyRequest"("submitterHash", "createdAt");
