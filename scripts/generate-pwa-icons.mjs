import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const publicDirectory = fileURLToPath(new URL("../public/", import.meta.url));
const source = await readFile(new URL("../public/poems-mark.svg", import.meta.url));
for (const [filename, size] of [["poems-icon-192.png", 192], ["poems-icon-512.png", 512], ["apple-touch-icon.png", 180]]) {
  await sharp(source).resize(size, size, { fit: "contain", background: "#f8f5ef" }).png({ compressionLevel: 9 }).toFile(`${publicDirectory}${filename}`);
}
