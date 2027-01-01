CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");
CREATE INDEX "Category_isVisible_title_idx" ON "Category"("isVisible", "title");

CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Tag_slug_key" ON "Tag"("slug");

CREATE TABLE "PoemCategory" (
    "poemId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    CONSTRAINT "PoemCategory_pkey" PRIMARY KEY ("poemId", "categoryId")
);
CREATE INDEX "PoemCategory_categoryId_poemId_idx" ON "PoemCategory"("categoryId", "poemId");
ALTER TABLE "PoemCategory" ADD CONSTRAINT "PoemCategory_poemId_fkey" FOREIGN KEY ("poemId") REFERENCES "Poem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PoemCategory" ADD CONSTRAINT "PoemCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PoemTag" (
    "poemId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    CONSTRAINT "PoemTag_pkey" PRIMARY KEY ("poemId", "tagId")
);
CREATE INDEX "PoemTag_tagId_poemId_idx" ON "PoemTag"("tagId", "poemId");
ALTER TABLE "PoemTag" ADD CONSTRAINT "PoemTag_poemId_fkey" FOREIGN KEY ("poemId") REFERENCES "Poem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PoemTag" ADD CONSTRAINT "PoemTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
