import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

test("installable site raster icons have their declared dimensions", async () => {
  for (const [path, size] of [
    ["../public/poems-icon-192.png", 192],
    ["../public/poems-icon-512.png", 512],
    ["../public/apple-touch-icon.png", 180],
  ] as const) {
    const image = sharp(await readFile(new URL(path, import.meta.url)));
    const metadata = await image.metadata();
    assert.equal(metadata.format, "png", path);
    assert.equal(metadata.width, size, path);
    assert.equal(metadata.height, size, path);
  }
});
