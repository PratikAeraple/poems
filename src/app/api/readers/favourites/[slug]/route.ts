import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/auth";
import { currentReader } from "@/lib/reader-auth";
import { db } from "@/lib/db";
import { publicPoemWhere } from "@/lib/poems";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
type Context = { params: Promise<{ slug: string }> };

async function authorizedPublicPoem(slug: string) {
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) return null;
  return db.poem.findFirst({ where: { ...publicPoemWhere, slug }, select: { id: true } });
}

export async function POST(_request: Request, context: Context) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });
  const { slug } = await context.params;
  const poem = await authorizedPublicPoem(slug);
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers });
  await db.readerFavourite.upsert({ where: { readerId_poemId: { readerId: reader.id, poemId: poem.id } }, create: { readerId: reader.id, poemId: poem.id }, update: {} });
  return NextResponse.json({ saved: true }, { headers });
}

export async function DELETE(_request: Request, context: Context) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers });
  const { slug } = await context.params;
  const poem = await authorizedPublicPoem(slug);
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers });
  await db.readerFavourite.deleteMany({ where: { readerId: reader.id, poemId: poem.id } });
  return NextResponse.json({ saved: false }, { headers });
}
