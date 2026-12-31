import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import argon2 from "argon2";
import * as OTPAuth from "otpauth";
import qrcode from "qrcode-terminal";
import { db } from "../src/lib/db";
import { encryptSecret } from "../src/lib/crypto";
import { getSiteBranding } from "../src/lib/branding";
const roles = ["OWNER", "DEVELOPER"] as const;
type AdminRole = (typeof roles)[number];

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

async function plain(question: string) {
  if (!stdin.isTTY) throw new Error("Run this command in an interactive terminal");
  const rl = createInterface({ input: stdin, output: stdout });
  try { return (await rl.question(question)).trim(); } finally { rl.close(); }
}

async function operatorAdminId() {
  const email = (await plain("Your active administrator email: ")).trim().toLowerCase();
  const operator = await db.admin.findUnique({ where: { email }, select: { id: true, isActive: true } });
  if (!operator?.isActive) throw new Error("An active administrator account is required to record this operation.");
  return operator.id;
}

async function credentials() {
  const displayName = await plain("Administrator name: ");
  const email = (await plain("Administrator email: ")).trim().toLowerCase();
  if (!displayName || displayName.length > 120 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254) throw new Error("Enter a valid name and email.");
  const password = await hidden("Password (minimum 16 characters): ");
  const confirmation = await hidden("Confirm password: ");
  if (password.length < 16 || password.length > 1024 || password !== confirmation) throw new Error("Passwords must match and contain 16–1024 characters.");
  return { displayName, email, password };
}

async function newTotp(email: string) {
  const branding = await getSiteBranding();
  return new OTPAuth.TOTP({ issuer: branding.siteName, label: email, algorithm: "SHA1", digits: 6, period: 30, secret: new OTPAuth.Secret() });
}

async function showAndVerifyTotp(totp: OTPAuth.TOTP) {
  console.log("Scan this one-time enrollment QR in the authenticator app:");
  await new Promise<void>((resolve) => qrcode.generate(totp.toString(), { small: true }, (code) => { console.log(code); resolve(); }));
  console.log(`Manual setup key (shown once): ${totp.secret.base32}`);
  const code = await plain("Enter the current six-digit authenticator code: ");
  if (!/^\d{6}$/.test(code) || totp.validate({ token: code, window: 1 }) === null) throw new Error("Authenticator code was not verified. No account changes were saved.");
}

async function initializeFirstAdmin() {
  if (await db.admin.count()) throw new Error("An administrator already exists; initial setup is refused.");
  const { displayName, email, password } = await credentials();
  const totp = await newTotp(email);
  await showAndVerifyTotp(totp);
  const admin = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(771903241)`;
    if (await tx.admin.count()) throw new Error("An administrator already exists; initial setup is refused.");
    const created = await tx.admin.create({ data: { email, displayName, role: "OWNER", passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }), totpSecretCipher: encryptSecret(totp.secret.base32) } });
      await tx.auditEvent.create({ data: { actorKind: "BOOTSTRAP", actorLabel: "Interactive initial setup", action: "admin.initialize", resource: "admin", resourceId: created.id } });
    return created;
  });
  console.log(`Initial owner created: ${admin.email}`);
  console.log("Enrollment material is not stored in the repository or printed again.");
}

async function createAdmin() {
  const actorId = await operatorAdminId();
  const { displayName, email, password } = await credentials();
  if (await db.admin.findUnique({ where: { email }, select: { id: true } })) throw new Error("An account already exists for that email.");
  const roleInput = (await plain("Role (OWNER or DEVELOPER): ")).toUpperCase();
  if (!roles.includes(roleInput as AdminRole)) throw new Error("Choose OWNER or DEVELOPER.");
  const role = roleInput as AdminRole;
  const totp = await newTotp(email);
  await showAndVerifyTotp(totp);
  try {
    const admin = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(771903241)`;
      const created = await tx.admin.create({ data: { email, displayName, role, passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }), totpSecretCipher: encryptSecret(totp.secret.base32) } });
      await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.create", resource: "admin", resourceId: created.id, details: { role } } });
      return created;
    });
    console.log(`Administrator created: ${admin.email} (${admin.role}).`);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") throw new Error("An account already exists for that email.");
    throw error;
  }
}

async function listAdmins() {
  const admins = await db.admin.findMany({ orderBy: [{ createdAt: "asc" }, { email: "asc" }], select: { displayName: true, email: true, role: true, isActive: true, createdAt: true } });
  if (!admins.length) { console.log("No administrator accounts."); return; }
  for (const admin of admins) console.log(`${admin.isActive ? "ACTIVE" : "DISABLED"}\t${admin.role}\t${admin.displayName}\t${admin.email}\t${admin.createdAt.toISOString()}`);
}

async function chooseAdmin() {
  const email = (await plain("Administrator email: ")).toLowerCase();
  const admin = await db.admin.findUnique({ where: { email } });
  if (!admin) throw new Error("No administrator found for that email.");
  return admin;
}

async function passwordReset() {
  const actorId = await operatorAdminId();
  const admin = await chooseAdmin();
  const password = await hidden("New password (minimum 16 characters): ");
  const confirmation = await hidden("Confirm password: ");
  if (password.length < 16 || password.length > 1024 || password !== confirmation) throw new Error("Passwords must match and contain 16–1024 characters.");
  await db.$transaction(async (tx) => {
    await tx.admin.update({ where: { id: admin.id }, data: { passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }) } });
    await tx.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.password_reset", resource: "admin", resourceId: admin.id } });
  });
  console.log("Password updated; all sessions for this administrator were revoked. TOTP enrollment was preserved.");
}

async function totpReset() {
  const actorId = await operatorAdminId();
  const admin = await chooseAdmin();
  const totp = await newTotp(admin.email);
  await showAndVerifyTotp(totp);
  await db.$transaction(async (tx) => {
    await tx.admin.update({ where: { id: admin.id }, data: { totpSecretCipher: encryptSecret(totp.secret.base32) } });
    await tx.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.totp_reset", resource: "admin", resourceId: admin.id } });
  });
  console.log("Authenticator enrollment replaced; all sessions for this administrator were revoked.");
}

async function resetAll() {
  const actorId = await operatorAdminId();
  const admin = await chooseAdmin();
  const password = await hidden("New password (minimum 16 characters): ");
  const confirmation = await hidden("Confirm password: ");
  if (password.length < 16 || password.length > 1024 || password !== confirmation) throw new Error("Passwords must match and contain 16–1024 characters.");
  const totp = await newTotp(admin.email);
  await showAndVerifyTotp(totp);
  await db.$transaction(async (tx) => {
    await tx.admin.update({ where: { id: admin.id }, data: { passwordHash: await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }), totpSecretCipher: encryptSecret(totp.secret.base32) } });
    await tx.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.full_reset", resource: "admin", resourceId: admin.id } });
  });
  console.log("Password and authenticator enrollment reset; all sessions were revoked.");
}

async function disableAdmin() {
  const actorId = await operatorAdminId();
  const admin = await chooseAdmin();
  if (!admin.isActive) { console.log("Administrator is already disabled."); return; }
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(771903241)`;
    const target = await tx.admin.findUniqueOrThrow({ where: { id: admin.id } });
    if (target.role === "OWNER" && await tx.admin.count({ where: { role: "OWNER", isActive: true } }) <= 1) throw new Error("Cannot disable the last active owner.");
    await tx.admin.update({ where: { id: target.id }, data: { isActive: false } });
    await tx.adminSession.updateMany({ where: { adminId: target.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.disable", resource: "admin", resourceId: target.id } });
  });
  console.log("Administrator disabled and sessions revoked.");
}

async function changeRole() {
  const actorId = await operatorAdminId();
  const admin = await chooseAdmin();
  const roleInput = (await plain("New role (OWNER or DEVELOPER): ")).toUpperCase();
  if (!roles.includes(roleInput as AdminRole)) throw new Error("Choose OWNER or DEVELOPER.");
  const role = roleInput as AdminRole;
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(771903241)`;
    const target = await tx.admin.findUniqueOrThrow({ where: { id: admin.id } });
    if (target.isActive && target.role === "OWNER" && role !== "OWNER" && await tx.admin.count({ where: { role: "OWNER", isActive: true } }) <= 1) throw new Error("Cannot demote the last active owner.");
    await tx.admin.update({ where: { id: target.id }, data: { role } });
    await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.role_change", resource: "admin", resourceId: target.id, details: { oldRole: target.role, newRole: role } } });
  });
  console.log(`Role updated to ${role}.`);
}

async function revokeSessions() {
  const actorId = await operatorAdminId();
  const admin = await chooseAdmin();
  const result = await db.$transaction(async (tx) => {
    const revoked = await tx.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: actorId, action: "admin.sessions_revoke", resource: "admin", resourceId: admin.id, details: { count: revoked.count } } });
    return revoked.count;
  });
  console.log(`Revoked ${result} active session(s).`);
}

async function main() {
  const command = process.argv[2];
  try {
    if (command === "init") await initializeFirstAdmin();
    else if (command === "create") await createAdmin();
    else if (command === "list") await listAdmins();
    else if (command === "disable") await disableAdmin();
    else if (command === "password-reset") await passwordReset();
    else if (command === "reset-all") await resetAll();
    else if (command === "totp-reset") await totpReset();
    else if (command === "revoke-sessions") await revokeSessions();
    else if (command === "role") await changeRole();
    else throw new Error("Usage: admin-cli.ts init|create|list|disable|password-reset|reset-all|totp-reset|revoke-sessions|role");
  } finally { await db.$disconnect(); }
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.name === "Error") console.error(error.message);
  else console.error(`Administrator operation failed error_type=${error instanceof Error ? error.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "Error" : "Unknown"}`);
  process.exitCode = 1;
});
