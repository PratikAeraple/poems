-- GIN expression matches the public search query while leaving the Prisma model unchanged.
-- Search rows are still filtered by publication and visibility in every request.
CREATE INDEX "Poem_public_search_gin_idx"
ON "Poem" USING GIN (
  to_tsvector('simple'::regconfig, coalesce("title", '') || ' ' || coalesce("excerpt", '') || ' ' || "content")
);
