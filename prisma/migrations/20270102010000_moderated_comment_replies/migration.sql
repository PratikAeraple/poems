ALTER TABLE "PoemComment" ADD COLUMN "parentId" TEXT;
CREATE INDEX "PoemComment_parentId_status_createdAt_idx" ON "PoemComment"("parentId", "status", "createdAt");
ALTER TABLE "PoemComment" ADD CONSTRAINT "PoemComment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "PoemComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
