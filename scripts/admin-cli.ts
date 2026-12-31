import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import argon2 from "argon2";
import * as OTPAuth from "otpauth";
import { db } from "../src/lib/db";
import { encryptSecret } from "../src/lib/crypto";

function hidden(label: string) {
  return new Promise<string>((resolve, reject) => {
    if (!stdin.isTTY || !stdin.setRawMode) return reject(new Error("Run this command in an interactive terminal"));
    stdout.write(label);
    let value = "";
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\u0003") { stdin.setRawMode(false); stdin.off("data", onData); reject(new Error("Cancelled")); return; }
        if (char === "\r" || char === "\n") { stdin.setRawMode(false); stdin.off("data", onData); stdout.write("\n"); resolve(value); return; }
        if (char === "\u007f") value = value.slice(0, -1); else value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function plain(question: string) { const rl = createInterface({ input: stdin, output: stdout }); try { return (await rl.question(question)).trim(); } finally { rl.close(); } }

async function enroll() {
  if (await db.admin.count()) throw new Error("An administrator already exists; first-admin initialization is refused.");
  const displayName = await plain("Administrator name: ");
  const email = (await plain("Administrator email: ")).toLowerCase();
  if (!displayName || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("A valid name and email are required.");
  const password = await hidden("Password (minimum 16 characters): ");
  const confirmation = await hidden("Confirm password: ");
  if (password.length < 16 || password !== confirmation) throw new Error("Passwords must match and be at least 16 characters.");
  const totp = new OTPAuth.TOTP({ issuer: "Words by Pratik", label: email, algorithm: "SHA1", digits: 6, period: 30, secret: new OTPAuth.Secret() });
  const admin = await db.admin.create({ data: { email, displayName, passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }), totpSecretCipher: encryptSecret(totp.secret.base32) } });
  console.log(`Administrator initialized: ${admin.email}`);
  console.log("Add this authenticator URI to a TOTP app now. It is shown once:");
  console.log(totp.toString());
}

async function reset() {
  const email = (await plain("Administrator email: ")).toLowerCase();
  const admin = await db.admin.findUnique({ where: { email } });
  if (!admin) throw new Error("No administrator found for that email.");
  const password = await hidden("New password (minimum 16 characters): ");
  const confirmation = await hidden("Confirm password: ");
  if (password.length < 16 || password !== confirmation) throw new Error("Passwords must match and be at least 16 characters.");
  const totp = new OTPAuth.TOTP({ issuer: "Words by Pratik", label: email, algorithm: "SHA1", digits: 6, period: 30, secret: new OTPAuth.Secret() });
  await db.$transaction([
    db.admin.update({ where: { id: admin.id }, data: { passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }), totpSecretCipher: encryptSecret(totp.secret.base32) } }),
    db.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  console.log("Password and authenticator enrollment reset. All sessions were revoked.");
  console.log("Add this authenticator URI to a TOTP app now. It is shown once:");
  console.log(totp.toString());
}

async function main() {
  const command = process.argv[2];
  try {
    if (command === "init") await enroll();
    else if (command === "reset") await reset();
    else throw new Error("Usage: admin-cli.ts init|reset");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.name === "Error") console.error(error.message);
  else console.error(`Administrator operation failed error_type=${error instanceof Error ? error.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "Error" : "Unknown"}`);
  process.exitCode = 1;
});
