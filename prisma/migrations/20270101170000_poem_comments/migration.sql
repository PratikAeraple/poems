CREATE TYPE "CommentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SPAM');

CREATE TABLE "PoemComment" (
    "id" TEXT NOT NULL,
    "poemId" TEXT NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "body" TEXT NOT NULL,
    "status" "CommentStatus" NOT NULL DEFAULT 'PENDING',
    "submitterHash" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moderatedAt" TIMESTAMPTZ(3),
    "moderatedById" TEXT,

    CONSTRAINT "PoemComment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PoemComment_poemId_status_createdAt_idx" ON "PoemComment"("poemId", "status", "createdAt");
CREATE INDEX "PoemComment_status_createdAt_idx" ON "PoemComment"("status", "createdAt");
CREATE INDEX "PoemComment_submitterHash_createdAt_idx" ON "PoemComment"("submitterHash", "createdAt");

ALTER TABLE "PoemComment" ADD CONSTRAINT "PoemComment_poemId_fkey" FOREIGN KEY ("poemId") REFERENCES "Poem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PoemComment" ADD CONSTRAINT "PoemComment_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
