import { randomUUID } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBoundedJson } from "@/lib/bounded-json";
import { transformMediaImage, type MediaCropPreset, type SupportedImage } from "@/lib/media-image";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
const schema = z.object({
  crop: z.enum(["original", "square", "portrait", "landscape"]).default("original"),
  targetWidth: z.union([z.literal(800), z.literal(1200), z.literal(1600), z.literal(2400), z.null()]).default(null),
}).strict();
const supported: Record<string, SupportedImage> = {
  "image/png": { mime: "image/png", ext: "png" },
  "image/jpeg": { mime: "image/jpeg", ext: "jpg" },
  "image/webp": { mime: "image/webp", ext: "webp" },
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers }); }
  const body = await readBoundedJson(request, 2048);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_transform" }, { status: body.reason === "too_large" ? 413 : 400, headers });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_transform" }, { status: 400, headers });
  const { id } = await params;
  if (!/^[a-z0-9]{20,32}$/i.test(id)) return NextResponse.json({ error: "media_not_found" }, { status: 404, headers });
  const asset = await db.mediaAsset.findUnique({ where: { id }, select: { storedName: true, originalName: true, mimeType: true, altText: true, caption: true, folder: true } });
  const source = asset ? supported[asset.mimeType] : null;
  if (!asset || !source || !/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(asset.storedName)) return NextResponse.json({ error: "media_not_found" }, { status: 404, headers });
  const mediaRoot = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
  const sourcePath = path.resolve(/* turbopackIgnore: true */ mediaRoot, asset.storedName);
  if (path.dirname(sourcePath) !== mediaRoot) return NextResponse.json({ error: "media_not_found" }, { status: 404, headers });
  let output: Buffer;
  try { output = await transformMediaImage(await readFile(/* turbopackIgnore: true */ sourcePath), source, parsed.data.crop as MediaCropPreset, parsed.data.targetWidth); }
  catch { return NextResponse.json({ error: "image_transform_failed" }, { status: 422, headers }); }
  if (!output.length || output.length > 8 * 1024 * 1024) return NextResponse.json({ error: "transformed_image_too_large" }, { status: 413, headers });
  const storedName = `${randomUUID()}.${source.ext}`;
  const destination = path.join(/* turbopackIgnore: true */ mediaRoot, storedName);
  try {
    await writeFile(/* turbopackIgnore: true */ destination, output, { flag: "wx", mode: 0o640 });
    const created = await db.$transaction(async (tx) => {
      const derived = await tx.mediaAsset.create({ data: { storedName, originalName: `${asset.originalName.replace(/\.[^.]+$/, "").slice(0, 165)}-edited.${source.ext}`, mimeType: source.mime, sizeBytes: output.byteLength, altText: asset.altText, caption: asset.caption, folder: asset.folder, isPublic: false, adminId: admin.id } });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "media.transform", resource: "media", resourceId: derived.id, details: { sourceId: id, crop: parsed.data.crop, targetWidth: parsed.data.targetWidth } } });
      return derived;
    });
    return NextResponse.json({ id: created.id, name: created.originalName, mimeType: created.mimeType, sizeBytes: created.sizeBytes, url: `/api/media/${created.id}` }, { status: 201, headers });
  } catch {
    await unlink(/* turbopackIgnore: true */ destination).catch(() => undefined);
    return NextResponse.json({ error: "image_transform_not_saved" }, { status: 500, headers });
  }
}
