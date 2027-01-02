import sharp from "sharp";

export type SupportedImage = { mime: "image/png" | "image/jpeg" | "image/webp"; ext: "png" | "jpg" | "webp" };
export type MediaCropPreset = "original" | "square" | "portrait" | "landscape";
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

/** Creates an optimized derivative; the source file is never modified. */
export async function transformMediaImage(bytes: Uint8Array, source: SupportedImage, crop: MediaCropPreset, targetWidth: 800 | 1200 | 1600 | 2400 | null): Promise<Buffer> {
  const input = sharp(Buffer.from(bytes), { limitInputPixels: maxPixels, failOn: "error", animated: false, sequentialRead: true });
  const metadata = await input.metadata();
  const expectedFormat = source.ext === "jpg" ? "jpeg" : source.ext;
  if (metadata.format !== expectedFormat || !metadata.width || !metadata.height) throw new Error("Image data does not match its declared file type");
  const oriented = await input.rotate().toBuffer({ resolveWithObject: true });
  let pipeline = sharp(oriented.data, { limitInputPixels: maxPixels, failOn: "error", animated: false, sequentialRead: true });
  const ratios: Record<Exclude<MediaCropPreset, "original">, number> = { square: 1, portrait: 4 / 5, landscape: 16 / 9 };
  if (crop !== "original") {
    const ratio = ratios[crop];
    let width = oriented.info.width;
    let height = oriented.info.height;
    let left = 0;
    let top = 0;
    if (width / height > ratio) {
      const nextWidth = Math.max(1, Math.floor(height * ratio));
      left = Math.floor((width - nextWidth) / 2);
      width = nextWidth;
    } else {
      const nextHeight = Math.max(1, Math.floor(width / ratio));
      top = Math.floor((height - nextHeight) / 2);
      height = nextHeight;
    }
    pipeline = pipeline.extract({ left, top, width, height });
  }
  if (targetWidth) pipeline = pipeline.resize({ width: targetWidth, height: targetWidth, fit: "inside", withoutEnlargement: true });
  if (source.ext === "jpg") return pipeline.jpeg({ quality: 84, mozjpeg: true, progressive: true }).toBuffer();
  if (source.ext === "webp") return pipeline.webp({ quality: 82, effort: 4 }).toBuffer();
  return pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}
