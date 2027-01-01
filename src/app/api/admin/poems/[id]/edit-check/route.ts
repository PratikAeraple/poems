import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { readBoundedJson } from "@/lib/bounded-json";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } }); }
  const { id } = await params;
  if (!id || id.length > 32) return NextResponse.json({ error: "invalid_poem" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const body = await readBoundedJson(request, 256);
  if (!body.ok) return NextResponse.json({ error: "invalid_revision" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const parsed = z.object({ expectedUpdatedAt: z.iso.datetime({ offset: true }).max(40) }).strict().safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_revision" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const poem = await db.poem.findUnique({ where: { id }, select: { updatedAt: true } });
  if (!poem) return NextResponse.json({ error: "poem_not_found" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const currentRevision = poem.updatedAt.toISOString();
  if (currentRevision !== new Date(parsed.data.expectedUpdatedAt).toISOString()) return NextResponse.json({ error: "edit_conflict", currentUpdatedAt: currentRevision }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
