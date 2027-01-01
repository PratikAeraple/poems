CREATE TABLE "PoemLike" (
    "id" TEXT NOT NULL,
    "poemId" TEXT NOT NULL,
    "voterHash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PoemLike_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PoemLike_poemId_voterHash_key" ON "PoemLike"("poemId", "voterHash");
CREATE INDEX "PoemLike_poemId_createdAt_idx" ON "PoemLike"("poemId", "createdAt");
ALTER TABLE "PoemLike" ADD CONSTRAINT "PoemLike_poemId_fkey" FOREIGN KEY ("poemId") REFERENCES "Poem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
