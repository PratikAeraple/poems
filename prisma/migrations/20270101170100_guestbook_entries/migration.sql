CREATE TYPE "GuestbookVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

CREATE TABLE "GuestbookEntry" (
    "id" TEXT NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "favouritePoem" VARCHAR(180),
    "body" TEXT NOT NULL,
    "visibility" "GuestbookVisibility" NOT NULL DEFAULT 'PUBLIC',
    "status" "CommentStatus" NOT NULL DEFAULT 'PENDING',
    "submitterHash" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moderatedAt" TIMESTAMPTZ(3),
    "moderatedById" TEXT,
    CONSTRAINT "GuestbookEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GuestbookEntry_status_visibility_createdAt_idx" ON "GuestbookEntry"("status", "visibility", "createdAt");
CREATE INDEX "GuestbookEntry_submitterHash_createdAt_idx" ON "GuestbookEntry"("submitterHash", "createdAt");
ALTER TABLE "GuestbookEntry" ADD CONSTRAINT "GuestbookEntry_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
