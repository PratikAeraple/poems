ALTER TABLE "Reader" ADD COLUMN "avatarStoredName" VARCHAR(41);
CREATE UNIQUE INDEX "Reader_avatarStoredName_key" ON "Reader"("avatarStoredName");
