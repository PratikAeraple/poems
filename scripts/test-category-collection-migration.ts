import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { db } from "../src/lib/db";

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (process.env.POEMS_TEST_MODE !== "1" || url.pathname !== "/poems_test" || !["localhost", "127.0.0.1", "db"].includes(url.hostname)) {
    throw new Error("Refusing category merge test outside the isolated poems_test database");
  }
  const suffix = `${Date.now()}-${process.pid}`;
  const existingSlug = `e2e-merge-existing-${suffix}`;
  const newSlug = `e2e-merge-new-${suffix}`;
  const poem = await db.poem.create({ data: { title: "Category merge fixture", slug: `e2e-merge-poem-${suffix}`, content: "Synthetic migration fixture", status: "DRAFT", language: "en", writingType: "poem" } });
  const existingCollection = await db.collection.create({ data: { title: "Existing destination", slug: existingSlug, description: "Keep this description", isVisible: true, sortOrder: 7 } });
  const existingCategory = await db.category.create({ data: { title: "Merged category", slug: existingSlug, description: "Category description", isVisible: false } });
  const newCategory = await db.category.create({ data: { title: "New destination", slug: newSlug, description: "New description", isVisible: true } });
  await db.poemCategory.createMany({ data: [{ poemId: poem.id, categoryId: existingCategory.id }, { poemId: poem.id, categoryId: newCategory.id }] });
  try {
    const sql = await readFile("prisma/migrations/20270102120000_merge_categories_into_collections/migration.sql", "utf8");
    for (const statement of sql.split(";\n").map((item) => item.trim()).filter(Boolean)) await db.$executeRawUnsafe(statement);
    const [matched, created, links, retainedCategories, retainedLinks] = await Promise.all([
      db.collection.findUniqueOrThrow({ where: { id: existingCollection.id } }),
      db.collection.findUnique({ where: { slug: newSlug } }),
      db.poemCollection.findMany({ where: { poemId: poem.id } }),
      db.category.count({ where: { id: { in: [existingCategory.id, newCategory.id] } } }),
      db.poemCategory.count({ where: { poemId: poem.id } }),
    ]);
    assert.equal(matched.description, "Keep this description");
    assert.equal(matched.isVisible, false);
    assert.equal(matched.sortOrder, 7);
    assert.ok(created);
    assert.equal(created.description, "New description");
    assert.equal(created.isVisible, true);
    assert.deepEqual(new Set(links.map((item) => item.collectionId)), new Set([existingCollection.id, created.id]));
    assert.equal(retainedCategories, 2);
    assert.equal(retainedLinks, 2);
  } finally {
    await db.poem.delete({ where: { id: poem.id } });
    await db.category.deleteMany({ where: { id: { in: [existingCategory.id, newCategory.id] } } });
    await db.collection.deleteMany({ where: { id: { in: [existingCollection.id, `category-${newCategory.id}`] } } });
  }
}

main().then(() => db.$disconnect()).catch(async (error: unknown) => { console.error(error); await db.$disconnect(); process.exitCode = 1; });
