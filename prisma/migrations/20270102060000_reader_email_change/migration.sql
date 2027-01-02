ALTER TYPE "ReaderTokenKind" ADD VALUE IF NOT EXISTS 'CHANGE_EMAIL';

ALTER TABLE "Reader" ADD COLUMN "pendingEmail" VARCHAR(254);
CREATE UNIQUE INDEX "Reader_pendingEmail_key" ON "Reader"("pendingEmail");
