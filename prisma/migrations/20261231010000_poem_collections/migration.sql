CREATE TABLE "PoemCollection" (
  "poemId" TEXT NOT NULL,
  "collectionId" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "PoemCollection_pkey" PRIMARY KEY ("poemId", "collectionId")
);

CREATE INDEX "PoemCollection_collectionId_sortOrder_idx" ON "PoemCollection"("collectionId", "sortOrder");

ALTER TABLE "PoemCollection"
  ADD CONSTRAINT "PoemCollection_poemId_fkey"
  FOREIGN KEY ("poemId") REFERENCES "Poem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PoemCollection"
  ADD CONSTRAINT "PoemCollection_collectionId_fkey"
  FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
