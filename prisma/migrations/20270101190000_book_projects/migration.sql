-- Additive author manuscript workspace. Entries snapshot writing so later source edits
-- do not silently change a prepared book.
CREATE TABLE "BookProject" (
  "id" TEXT NOT NULL,
  "title" VARCHAR(180) NOT NULL,
  "subtitle" VARCHAR(240) NOT NULL DEFAULT '',
  "authorName" VARCHAR(120) NOT NULL DEFAULT 'Simran',
  "trimSize" VARCHAR(20) NOT NULL DEFAULT '6x9',
  "dedication" TEXT NOT NULL DEFAULT '',
  "biography" TEXT NOT NULL DEFAULT '',
  "archivedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "BookProject_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BookProject_archivedAt_updatedAt_idx" ON "BookProject"("archivedAt", "updatedAt");

CREATE TABLE "BookSection" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "title" VARCHAR(180) NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "BookSection_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BookSection_projectId_sortOrder_idx" ON "BookSection"("projectId", "sortOrder");
ALTER TABLE "BookSection" ADD CONSTRAINT "BookSection_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "BookProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BookEntry" (
  "id" TEXT NOT NULL,
  "sectionId" TEXT NOT NULL,
  "sourcePoemId" TEXT,
  "title" VARCHAR(180) NOT NULL,
  "content" TEXT NOT NULL,
  "contentJson" JSONB,
  "language" VARCHAR(24) NOT NULL DEFAULT 'en',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "startOnNewPage" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "BookEntry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BookEntry_sectionId_sortOrder_idx" ON "BookEntry"("sectionId", "sortOrder");
CREATE INDEX "BookEntry_sourcePoemId_idx" ON "BookEntry"("sourcePoemId");
ALTER TABLE "BookEntry" ADD CONSTRAINT "BookEntry_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "BookSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookEntry" ADD CONSTRAINT "BookEntry_sourcePoemId_fkey" FOREIGN KEY ("sourcePoemId") REFERENCES "Poem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
