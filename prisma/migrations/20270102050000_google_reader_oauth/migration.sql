ALTER TABLE "Reader" ALTER COLUMN "passwordHash" DROP NOT NULL;

ALTER TABLE "Reader" ADD COLUMN "googleSubject" VARCHAR(255);

CREATE UNIQUE INDEX "Reader_googleSubject_key" ON "Reader"("googleSubject");
