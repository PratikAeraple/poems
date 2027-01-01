import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const querySchema = z.string().trim().min(2).max(80).refine((value) => !/[\u0000-\u001f\u007f]/.test(value));

export async function GET(request: Request) {
  await requireAdmin();
  const parsed = querySchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
  if (!parsed.success) return NextResponse.json({ results: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const q = parsed.data;
  const [poems, collections] = await Promise.all([
    db.poem.findMany({ where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] }, orderBy: { updatedAt: "desc" }, take: 8, select: { id: true, title: true, slug: true, status: true } }),
    db.collection.findMany({ where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] }, orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, title: true, slug: true, isVisible: true } }),
  ]);
  return NextResponse.json({ results: [
    ...poems.map((poem) => ({ kind: "poem" as const, label: poem.title, detail: `${poem.status.toLowerCase()} · /${poem.slug}`, href: `/admin/poems/${poem.id}` })),
    ...collections.map((collection) => ({ kind: "collection" as const, label: collection.title, detail: `${collection.isVisible ? "visible" : "hidden"} collection · /${collection.slug}`, href: `/admin/collections?q=${encodeURIComponent(collection.title)}` })),
  ] }, { headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
