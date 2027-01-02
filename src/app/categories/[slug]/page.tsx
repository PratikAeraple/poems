import { permanentRedirect, notFound } from "next/navigation";
import { db } from "@/lib/db";
export default async function CategoryRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const collection = await db.collection.findUnique({ where: { slug }, select: { slug: true } });
  if (!collection) notFound();
  permanentRedirect(`/collections/${collection.slug}`);
}
