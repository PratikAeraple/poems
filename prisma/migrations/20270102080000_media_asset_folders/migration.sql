ALTER TABLE "MediaAsset" ADD COLUMN "folder" TEXT NOT NULL DEFAULT '';
CREATE INDEX "MediaAsset_folder_createdAt_idx" ON "MediaAsset"("folder", "createdAt");
