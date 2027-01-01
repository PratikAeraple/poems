import sharp from "sharp";

export type SupportedImage = { mime: "image/png" | "image/jpeg" | "image/webp"; ext: "png" | "jpg" | "webp" };
const maxPixels = 40_000_000;
const maxDimension = 2400;

export async function normalizeMediaImage(bytes: Uint8Array, source: SupportedImage): Promise<Buffer> {
  const image = sharp(Buffer.from(bytes), { limitInputPixels: maxPixels, failOn: "error", animated: false, sequentialRead: true });
  const metadata = await image.metadata();
  const expectedFormat = source.ext === "jpg" ? "jpeg" : source.ext;
  if (metadata.format !== expectedFormat || !metadata.width || !metadata.height) throw new Error("Image data does not match its declared file type");
  const pipeline = image.rotate().resize({ width: maxDimension, height: maxDimension, fit: "inside", withoutEnlargement: true });
  if (source.ext === "jpg") return pipeline.jpeg({ quality: 84, mozjpeg: true, progressive: true }).toBuffer();
  if (source.ext === "webp") return pipeline.webp({ quality: 82, effort: 4 }).toBuffer();
  return pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}
