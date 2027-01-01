import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { normalizeMediaImage, type SupportedImage } from "@/lib/media-image";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxBytes = 8 * 1024 * 1024;
const maxLibraryBytes = 2 * 1024 * 1024 * 1024;
const maxAssets = 1000;

export function detectImageType(bytes: Uint8Array): SupportedImage | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return { mime: "image/png", ext: "png" };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes.length >= 12 && Buffer.from(bytes.subarray(0, 4)).toString("ascii") === "RIFF" && Buffer.from(bytes.subarray(8, 12)).toString("ascii") === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } }); }
  const rawLength = request.headers.get("content-length");
  const length = rawLength === null ? NaN : Number(rawLength);
  if (!Number.isSafeInteger(length) || length < 1) return NextResponse.json({ error: "content_length_required" }, { status: 411, headers: { "Cache-Control": "private, no-store" } });
  if (length > maxBytes + 64 * 1024) return NextResponse.json({ error: "file_too_large", limitBytes: maxBytes }, { status: 413, headers: { "Cache-Control": "private, no-store" } });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "invalid_upload" }, { status: 400 }); }
  const candidate = form.get("file");
  if (!(candidate instanceof File) || candidate.size < 1 || candidate.size > maxBytes) return NextResponse.json({ error: "file_too_large_or_missing", limitBytes: maxBytes }, { status: 413 });
  const bytes = new Uint8Array(await candidate.arrayBuffer());
  const detected = detectImageType(bytes);
  if (!detected || candidate.type !== detected.mime) return NextResponse.json({ error: "unsupported_image_type" }, { status: 415 });
  let optimized: Buffer;
  try { optimized = await normalizeMediaImage(bytes, detected); }
  catch { return NextResponse.json({ error: "invalid_image_data" }, { status: 415, headers: { "Cache-Control": "private, no-store" } }); }
  if (!optimized.length || optimized.length > maxBytes) return NextResponse.json({ error: "optimized_image_too_large", limitBytes: maxBytes }, { status: 413, headers: { "Cache-Control": "private, no-store" } });
  const usage = await db.mediaAsset.aggregate({ _count: { _all: true }, _sum: { sizeBytes: true } });
  if (usage._count._all >= maxAssets || (usage._sum.sizeBytes ?? 0) + optimized.byteLength > maxLibraryBytes) return NextResponse.json({ error: "media_storage_limit_reached" }, { status: 413, headers: { "Cache-Control": "private, no-store" } });
  const originalName = candidate.name.replace(/[\u0000-\u001f\u007f]/g, "").replaceAll("\\", "/").split("/").at(-1)?.slice(0, 180) || "image." + detected.ext;
  const storedName = randomUUID() + "." + detected.ext;
  const root = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
  const destination = path.join(/* turbopackIgnore: true */ root, storedName);
  await mkdir(root, { recursive: true, mode: 0o750 });
  await writeFile(destination, optimized, { flag: "wx", mode: 0o640 });
  try {
    const asset = await db.mediaAsset.create({ data: { storedName, originalName, mimeType: detected.mime, sizeBytes: optimized.byteLength, adminId: admin.id } });
    return NextResponse.json({ id: asset.id, name: asset.originalName, mimeType: asset.mimeType, sizeBytes: asset.sizeBytes, url: "/api/media/" + asset.id }, { status: 201, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    await unlink(destination).catch(() => undefined);
    return NextResponse.json({ error: "upload_not_saved" }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
  }
}
