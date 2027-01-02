import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/auth";
import { currentReader } from "@/lib/reader-auth";
import { db } from "@/lib/db";
import { isStoredReaderAvatar, removeStoredReaderAvatar } from "@/lib/reader-avatar";
import { transformMediaImage, type SupportedImage } from "@/lib/media-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" };
const maxBytes = 2 * 1024 * 1024;

function detectImageType(bytes: Uint8Array): SupportedImage | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return { mime: "image/png", ext: "png" };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes.length >= 12 && Buffer.from(bytes.subarray(0, 4)).toString("ascii") === "RIFF" && Buffer.from(bytes.subarray(8, 12)).toString("ascii") === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export async function GET() {
  const reader = await currentReader();
  if (!reader) return new NextResponse(null, { status: 401, headers: responseHeaders });
  const account = await db.reader.findUnique({ where: { id: reader.id }, select: { avatarStoredName: true } });
  if (!account || !isStoredReaderAvatar(account.avatarStoredName)) return new NextResponse(null, { status: 404, headers: responseHeaders });
  const root = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
  try {
    const bytes = await readFile(path.join(/* turbopackIgnore: true */ root, account.avatarStoredName));
    const mime = account.avatarStoredName.endsWith(".png") ? "image/png" : account.avatarStoredName.endsWith(".jpg") ? "image/jpeg" : "image/webp";
    return new NextResponse(bytes, { headers: { ...responseHeaders, "Content-Type": mime, "Content-Length": String(bytes.byteLength) } });
  } catch {
    return new NextResponse(null, { status: 404, headers: responseHeaders });
  }
}

export async function POST(request: Request) {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: responseHeaders }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1) return NextResponse.json({ error: "content_length_required" }, { status: 411, headers: responseHeaders });
  if (length > maxBytes + 64 * 1024) return NextResponse.json({ error: "file_too_large", limitBytes: maxBytes }, { status: 413, headers: responseHeaders });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "invalid_upload" }, { status: 400, headers: responseHeaders }); }
  const candidate = form.get("file");
  if (!(candidate instanceof File) || candidate.size < 1 || candidate.size > maxBytes) return NextResponse.json({ error: "file_too_large_or_missing", limitBytes: maxBytes }, { status: 413, headers: responseHeaders });
  const bytes = new Uint8Array(await candidate.arrayBuffer());
  const detected = detectImageType(bytes);
  if (!detected || candidate.type !== detected.mime) return NextResponse.json({ error: "unsupported_image_type" }, { status: 415, headers: responseHeaders });
  let optimized: Buffer;
  try { optimized = await transformMediaImage(bytes, detected, "square", 800); }
  catch { return NextResponse.json({ error: "invalid_image_data" }, { status: 415, headers: responseHeaders }); }
  if (!optimized.length || optimized.length > maxBytes) return NextResponse.json({ error: "optimized_image_too_large", limitBytes: maxBytes }, { status: 413, headers: responseHeaders });
  const root = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
  await mkdir(root, { recursive: true, mode: 0o750 });
  const storedName = `${randomUUID()}.${detected.ext}`;
  const destination = path.join(/* turbopackIgnore: true */ root, storedName);
  await writeFile(destination, optimized, { flag: "wx", mode: 0o640 });
  try {
    const account = await db.reader.findUnique({ where: { id: reader.id }, select: { avatarStoredName: true } });
    if (!account) { await unlink(destination).catch(() => undefined); return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders }); }
    const saved = await db.reader.updateMany({ where: { id: reader.id, verifiedAt: { not: null }, disabledAt: null, avatarStoredName: account.avatarStoredName }, data: { avatarStoredName: storedName } });
    if (!saved.count) { await unlink(destination).catch(() => undefined); return NextResponse.json({ error: "profile_changed_retry" }, { status: 409, headers: responseHeaders }); }
    await removeStoredReaderAvatar(account.avatarStoredName);
    return NextResponse.json({ saved: true }, { status: 201, headers: responseHeaders });
  } catch {
    await unlink(destination).catch(() => undefined);
    return NextResponse.json({ error: "profile_image_not_saved" }, { status: 500, headers: responseHeaders });
  }
}

export async function DELETE() {
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "same_origin_required" }, { status: 403, headers: responseHeaders }); }
  const reader = await currentReader();
  if (!reader) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  const account = await db.reader.findUnique({ where: { id: reader.id }, select: { avatarStoredName: true } });
  if (!account) return NextResponse.json({ error: "reader_sign_in_required" }, { status: 401, headers: responseHeaders });
  if (!account.avatarStoredName) return NextResponse.json({ removed: true }, { headers: responseHeaders });
  const removed = await db.reader.updateMany({ where: { id: reader.id, avatarStoredName: account.avatarStoredName }, data: { avatarStoredName: null } });
  if (!removed.count) return NextResponse.json({ error: "profile_changed_retry" }, { status: 409, headers: responseHeaders });
  await removeStoredReaderAvatar(account.avatarStoredName);
  return NextResponse.json({ removed: true }, { headers: responseHeaders });
}
