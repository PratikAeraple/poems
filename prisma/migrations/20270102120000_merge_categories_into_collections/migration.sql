-- Preserve every category and its old links while making each category available
-- as a collection. This is additive and safe to re-run in test environments.
WITH category_order AS (
  SELECT c."id", c."title", c."slug", c."description", c."isVisible",
         COALESCE((SELECT MAX("sortOrder") FROM "Collection"), -1)
           + ROW_NUMBER() OVER (ORDER BY c."createdAt", c."id") AS next_order
  FROM "Category" c
  WHERE NOT EXISTS (SELECT 1 FROM "Collection" existing WHERE existing."slug" = c."slug")
)
INSERT INTO "Collection" ("id", "title", "slug", "description", "isVisible", "sortOrder", "createdAt", "updatedAt")
SELECT 'category-' || "id", "title", "slug", "description", "isVisible", next_order, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM category_order
ON CONFLICT ("slug") DO NOTHING;

-- A same-slug collection keeps its title and sort position. Merge missing copy,
-- and make the combined destination hidden if either original was hidden.
UPDATE "Collection" destination
SET "description" = CASE WHEN destination."description" = '' THEN category."description" ELSE destination."description" END,
    "isVisible" = destination."isVisible" AND category."isVisible",
    "updatedAt" = CURRENT_TIMESTAMP
FROM "Category" category
WHERE destination."slug" = category."slug";

-- Copy links without removing their historical Category relationships.
INSERT INTO "PoemCollection" ("poemId", "collectionId", "sortOrder")
SELECT link."poemId", collection."id", 0
FROM "PoemCategory" link
JOIN "Category" category ON category."id" = link."categoryId"
JOIN "Collection" collection ON collection."slug" = category."slug"
ON CONFLICT ("poemId", "collectionId") DO NOTHING;
