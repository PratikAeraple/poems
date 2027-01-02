import assert from "node:assert/strict";
import test from "node:test";
import sharp, { type Sharp } from "sharp";
import { normalizeMediaImage, transformMediaImage } from "../src/lib/media-image";

async function pngWithMetadata() {
  return sharp({ create: { width: 3, height: 2, channels: 3, background: { r: 18, g: 52, b: 86 } } }).png().withMetadata({ orientation: 6 }).toBuffer();
}

test("media normalization keeps the supported format and strips metadata", async () => {
  const input = await pngWithMetadata();
  const output = await normalizeMediaImage(input, { mime: "image/png", ext: "png" });
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 2);
  assert.equal(metadata.height, 3);
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.xmp, undefined);
  assert.equal(metadata.orientation, undefined);
});

test("media normalization rejects content whose decoder format disagrees with its signature", async () => {
  const input = await pngWithMetadata();
  await assert.rejects(() => normalizeMediaImage(input, { mime: "image/jpeg", ext: "jpg" }), /does not match/);
});

test("media transformations make an oriented center-cropped derivative without enlarging it", async () => {
  const input = await pngWithMetadata();
  const output = await transformMediaImage(input, { mime: "image/png", ext: "png" }, "square", 1200);
  const sourceMetadata = await sharp(input).metadata();
  const outputMetadata = await sharp(output).metadata();
  assert.equal(sourceMetadata.width, 3);
  assert.equal(sourceMetadata.height, 2);
  assert.equal(outputMetadata.width, 2);
  assert.equal(outputMetadata.height, 2);
  assert.equal(outputMetadata.exif, undefined);
  await assert.rejects(() => transformMediaImage(input, { mime: "image/jpeg", ext: "jpg" }, "square", null), /does not match/);
});

test("media normalization bounds oversized dimensions and preserves supported encoding", async () => {
  const cases = [
    { ext: "jpg" as const, mime: "image/jpeg" as const, encode: (pipeline: Sharp) => pipeline.jpeg().toBuffer(), format: "jpeg" },
    { ext: "webp" as const, mime: "image/webp" as const, encode: (pipeline: Sharp) => pipeline.webp().toBuffer(), format: "webp" },
  ];
  for (const item of cases) {
    const input = await item.encode(sharp({ create: { width: 2501, height: 4, channels: 3, background: { r: 10, g: 20, b: 30 } } }));
    const output = await normalizeMediaImage(input, { ext: item.ext, mime: item.mime });
    const metadata = await sharp(output).metadata();
    assert.equal(metadata.format, item.format);
    assert.equal(metadata.width, 2400);
    assert.equal(metadata.height, 4);
    assert.equal(metadata.exif, undefined);
  }
});
