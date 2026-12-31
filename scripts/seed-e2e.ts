import argon2 from "argon2";
import * as OTPAuth from "otpauth";
import { db } from "../src/lib/db";
import { encryptSecret } from "../src/lib/crypto";

async function main() {
  if (process.env.POEMS_TEST_MODE !== "1") throw new Error("Refusing to seed unless POEMS_TEST_MODE=1");
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (url.pathname !== "/poems_test" || !["localhost", "127.0.0.1", "db"].includes(url.hostname)) throw new Error("Refusing to seed a non-test database");
  const secret = OTPAuth.Secret.fromBase32("JBSWY3DPEHPK3PXP");
  const admin = await db.admin.upsert({ where: { email: "test-owner@example.invalid" }, update: {}, create: { email: "test-owner@example.invalid", displayName: "Test Owner", passwordHash: await argon2.hash("not-a-production-password-123", { type: argon2.argon2id }), totpSecretCipher: encryptSecret(secret.base32) } });
  await db.poem.upsert({ where: { slug: "test-poem-synthetic" }, update: {}, create: { title: "A Synthetic Test Poem", slug: "test-poem-synthetic", content: "Only a fixture,\nfor the automated test.\n\nNot written for production.", status: "PUBLISHED", visibility: "PUBLIC", publishedAt: new Date(), language: "en", writingType: "poem" } });
  await db.poem.upsert({ where: { slug: "test-poem-scheduled" }, update: {}, create: { title: "A Due Scheduled Test Piece", slug: "test-poem-scheduled", content: "A synthetic scheduled test fixture.", status: "SCHEDULED", scheduledAt: new Date(Date.now() - 60_000), language: "en", writingType: "poem" } });
  console.log(`Synthetic fixtures are ready for ${admin.email}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Fixture setup failed");
  process.exitCode = 1;
}).finally(async () => db.$disconnect());
