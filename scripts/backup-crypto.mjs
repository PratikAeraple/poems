import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";

const [mode, keyPath] = process.argv.slice(2);
if (!["encrypt", "decrypt"].includes(mode) || !keyPath) throw new Error("Usage: backup-crypto.mjs encrypt|decrypt /protected/key/file");
const key = Buffer.from(readFileSync(keyPath, "utf8").trim(), "hex");
if (key.length !== 32) throw new Error("Backup key must be 32 bytes encoded as 64 hexadecimal characters");

async function write(buffer) { if (buffer.length && !process.stdout.write(buffer)) await once(process.stdout, "drain"); }
async function encrypt() {
  const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", key, iv);
  await write(Buffer.concat([Buffer.from("POEMSBK1"), iv]));
  for await (const chunk of process.stdin) await write(cipher.update(chunk));
  await write(cipher.final()); await write(cipher.getAuthTag());
}
async function decrypt() {
  let header = Buffer.alloc(0); let tail = Buffer.alloc(0); let decryptor;
  for await (const chunk of process.stdin) {
    let data = Buffer.from(chunk);
    if (header.length < 20) {
      const need = 20 - header.length; header = Buffer.concat([header, data.subarray(0, need)]); data = data.subarray(need);
      if (header.length === 20) {
        if (header.subarray(0, 8).toString() !== "POEMSBK1") throw new Error("Backup format is invalid");
        decryptor = createDecipheriv("aes-256-gcm", key, header.subarray(8));
      }
    }
    if (data.length) {
      const combined = Buffer.concat([tail, data]);
      const bodyLength = Math.max(0, combined.length - 16);
      if (bodyLength) {
        await write(decryptor.update(combined.subarray(0, bodyLength)));
      }
      tail = combined.subarray(bodyLength);
    }
  }
  if (header.length !== 20) throw new Error("Backup is incomplete");
  if (tail.length !== 16 || !decryptor) throw new Error("Backup is incomplete");
  decryptor.setAuthTag(tail);
  await write(decryptor.final());
}
if (mode === "encrypt") await encrypt(); else await decrypt();
