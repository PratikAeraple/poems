CREATE TYPE "ReaderTokenKind" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

CREATE TABLE "Reader" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "verifiedAt" TIMESTAMPTZ(3),
    "disabledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Reader_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Reader_email_key" ON "Reader"("email");
CREATE INDEX "Reader_verifiedAt_disabledAt_createdAt_idx" ON "Reader"("verifiedAt", "disabledAt", "createdAt");

CREATE TABLE "ReaderSession" (
    "id" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "readerId" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReaderSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ReaderSession_tokenHash_key" ON "ReaderSession"("tokenHash");
CREATE INDEX "ReaderSession_readerId_expiresAt_idx" ON "ReaderSession"("readerId", "expiresAt");
ALTER TABLE "ReaderSession" ADD CONSTRAINT "ReaderSession_readerId_fkey" FOREIGN KEY ("readerId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ReaderToken" (
    "id" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "readerId" TEXT NOT NULL,
    "kind" "ReaderTokenKind" NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "usedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReaderToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ReaderToken_tokenHash_key" ON "ReaderToken"("tokenHash");
CREATE INDEX "ReaderToken_readerId_kind_expiresAt_idx" ON "ReaderToken"("readerId", "kind", "expiresAt");
ALTER TABLE "ReaderToken" ADD CONSTRAINT "ReaderToken_readerId_fkey" FOREIGN KEY ("readerId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ReaderFavourite" (
    "readerId" TEXT NOT NULL,
    "poemId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReaderFavourite_pkey" PRIMARY KEY ("readerId", "poemId")
);
CREATE INDEX "ReaderFavourite_poemId_createdAt_idx" ON "ReaderFavourite"("poemId", "createdAt");
ALTER TABLE "ReaderFavourite" ADD CONSTRAINT "ReaderFavourite_readerId_fkey" FOREIGN KEY ("readerId") REFERENCES "Reader"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReaderFavourite" ADD CONSTRAINT "ReaderFavourite_poemId_fkey" FOREIGN KEY ("poemId") REFERENCES "Poem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ReaderAuthAttempt" (
    "keyHash" CHAR(64) NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "windowStartedAt" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ReaderAuthAttempt_pkey" PRIMARY KEY ("keyHash")
);
CREATE INDEX "ReaderAuthAttempt_updatedAt_idx" ON "ReaderAuthAttempt"("updatedAt");
