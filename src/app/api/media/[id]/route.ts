import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await db.mediaAsset.findUnique({ where: { id }, select: { storedName: true, mimeType: true, isPublic: true } });
  if (!asset) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!asset.isPublic && !await currentAdmin()) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(asset.storedName)) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  try {
    const root = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
    const file = await readFile(path.join(/* turbopackIgnore: true */ root, asset.storedName));
    return new NextResponse(file, { headers: { "Content-Type": asset.mimeType, "Content-Length": String(file.byteLength), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  } catch { return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } }); }
}
