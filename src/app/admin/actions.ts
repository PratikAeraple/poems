"use server";

import { createHash } from "node:crypto";
import argon2 from "argon2";
import * as OTPAuth from "otpauth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, requireAdmin, requireSameOrigin, sessionCookieName } from "@/lib/auth";
import { decryptSecret, hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";
import { cookies, headers } from "next/headers";

const loginSchema = z.object({ email: z.email().max(254), password: z.string().min(1).max(1024), code: z.string().regex(/^\d{6}$/) });

export async function loginAction(formData: FormData) {
  await requireSameOrigin();
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password"), code: formData.get("code") });
  if (!parsed.success) redirect("/admin/login?error=invalid");
  const email = parsed.data.email.trim().toLowerCase();
  const keyHash = createHash("sha256").update(`email:${email}`).digest("hex");
  const now = new Date();
  const throttle = await db.loginThrottle.findUnique({ where: { keyHash } });
  if (throttle?.blockedTo && throttle.blockedTo > now) redirect("/admin/login?error=invalid");
  const admin = await db.admin.findUnique({ where: { email } });
  let valid = false;
  if (admin?.isActive) {
    try {
      const passwordOk = await argon2.verify(admin.passwordHash, parsed.data.password);
      const totp = new OTPAuth.TOTP({ issuer: "Words by Pratik", label: email, algorithm: "SHA1", digits: 6, period: 30, secret: decryptSecret(admin.totpSecretCipher) });
      valid = passwordOk && totp.validate({ token: parsed.data.code, window: 1 }) !== null;
    } catch {
      valid = false;
    }
  } else {
    await argon2.hash(parsed.data.password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 });
  }
  if (!valid || !admin) {
    const windowFrom = throttle && now.getTime() - throttle.windowFrom.getTime() < 15 * 60_000 ? throttle.windowFrom : now;
    const attempts = throttle && windowFrom === throttle.windowFrom ? throttle.attempts + 1 : 1;
    await db.loginThrottle.upsert({
      where: { keyHash },
      create: { keyHash, attempts, windowFrom, blockedTo: attempts >= 7 ? new Date(now.getTime() + 15 * 60_000) : null },
      update: { attempts, windowFrom, blockedTo: attempts >= 7 ? new Date(now.getTime() + 15 * 60_000) : null },
    });
    redirect("/admin/login?error=invalid");
  }
  await db.loginThrottle.deleteMany({ where: { keyHash } });
  const session = await createSession(admin.id);
  const jar = await cookies();
  const requestHost = (await headers()).get("host")?.toLowerCase();
  jar.set(sessionCookieName, session.rawToken, { httpOnly: true, secure: sessionCookieSecure(process.env.NODE_ENV, process.env.POEMS_TEST_MODE, requestHost), sameSite: "strict", path: "/", expires: session.expiresAt });
  await db.auditEvent.create({ data: { adminId: admin.id, action: "admin.login", resource: "admin", resourceId: admin.id } });
  redirect("/admin");
}

export async function logoutAction() {
  await requireSameOrigin();
  const jar = await cookies();
  const token = jar.get(sessionCookieName)?.value;
  if (token) await db.adminSession.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  jar.delete(sessionCookieName);
  redirect("/admin/login");
}

const poemSchema = z.object({
  title: z.string().trim().min(1).max(180),
  slug: z.string().trim().min(1).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  content: z.string().min(1).max(60_000),
  language: z.enum(["en", "hi", "mr", "ur", "hinglish", "other"]),
  writingType: z.enum(["poem", "shayari", "thought", "letter", "story", "quote", "other"]),
  excerpt: z.string().max(320).optional(),
  collectionIds: z.array(z.string().min(1).max(32)).max(40),
  scheduledAt: z.string().optional(),
  intent: z.enum(["draft", "publish", "schedule"]),
});

function parsePoemForm(formData: FormData) {
  return poemSchema.safeParse({
    ...Object.fromEntries(formData.entries()),
    collectionIds: [...new Set(formData.getAll("collectionIds").map(String))],
  });
}

export async function savePoemAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = parsePoemForm(formData);
  if (!parsed.success) redirect("/admin/poems/new?error=invalid");
  const data = parsed.data;
  const scheduledAt = data.intent === "schedule" ? new Date(data.scheduledAt ?? "") : null;
  if (data.intent === "schedule" && (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())) redirect("/admin/poems/new?error=schedule");
  if (data.collectionIds.length && await db.collection.count({ where: { id: { in: data.collectionIds } } }) !== data.collectionIds.length) redirect("/admin/poems/new?error=collection");
  const prior = await db.poem.findUnique({ where: { slug: data.slug } });
  if (prior) redirect("/admin/poems/new?error=slug");
  const status = data.intent === "publish" ? "PUBLISHED" : data.intent === "schedule" ? "SCHEDULED" : "DRAFT";
  const publishedAt = status === "PUBLISHED" ? new Date() : null;
  const digest = createHash("sha256").update(`${data.title}\0${data.content}`).digest("hex");
  const poem = await db.$transaction(async (tx) => {
    const created = await tx.poem.create({ data: { title: data.title, slug: data.slug, content: data.content, language: data.language, writingType: data.writingType, excerpt: data.excerpt || null, status, publishedAt, scheduledAt: status === "SCHEDULED" ? scheduledAt : null, collectionLinks: { create: data.collectionIds.map((collectionId) => ({ collectionId })) } } });
    await tx.poemRevision.create({ data: { poemId: created.id, adminId: admin.id, version: 1, title: data.title, content: data.content, sha256: digest } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: status === "PUBLISHED" ? "poem.publish" : status === "SCHEDULED" ? "poem.schedule" : "poem.create_draft", resource: "poem", resourceId: created.id } });
    return created;
  });
  revalidatePath("/"); revalidatePath("/poems");
  redirect(`/admin/poems/${poem.id}`);
}

export async function updatePoemAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const parsed = parsePoemForm(formData);
  if (!parsed.success || !id) redirect(`/admin/poems/${encodeURIComponent(id)}/edit?error=invalid`);
  const data = parsed.data;
  const scheduledAt = data.intent === "schedule" ? new Date(data.scheduledAt ?? "") : null;
  if (data.intent === "schedule" && (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())) redirect(`/admin/poems/${id}/edit?error=schedule`);
  if (data.collectionIds.length && await db.collection.count({ where: { id: { in: data.collectionIds } } }) !== data.collectionIds.length) redirect(`/admin/poems/${id}/edit?error=collection`);
  const existing = await db.poem.findUnique({ where: { id } });
  if (!existing) redirect("/admin/poems?error=missing");
  const collision = await db.poem.findFirst({ where: { slug: data.slug, NOT: { id } } });
  if (collision) redirect(`/admin/poems/${id}/edit?error=slug`);
  const status = data.intent === "publish" ? "PUBLISHED" : data.intent === "schedule" ? "SCHEDULED" : existing.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const digest = createHash("sha256").update(`${data.title}\0${data.content}`).digest("hex");
  await db.$transaction(async (tx) => {
    const updated = await tx.poem.update({ where: { id }, data: { title: data.title, slug: data.slug, content: data.content, language: data.language, writingType: data.writingType, excerpt: data.excerpt || null, status, publishedAt: status === "PUBLISHED" ? existing.publishedAt ?? new Date() : null, scheduledAt: status === "SCHEDULED" ? scheduledAt : null } });
    await tx.poemCollection.deleteMany({ where: { poemId: id } });
    if (data.collectionIds.length) await tx.poemCollection.createMany({ data: data.collectionIds.map((collectionId) => ({ poemId: id, collectionId })) });
    const latest = await tx.poemRevision.findFirst({ where: { poemId: id }, orderBy: { version: "desc" } });
    if (latest?.sha256 !== digest) await tx.poemRevision.create({ data: { poemId: id, adminId: admin.id, version: (latest?.version ?? 0) + 1, title: data.title, content: data.content, sha256: digest } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: status === "PUBLISHED" ? "poem.update_published" : status === "SCHEDULED" ? "poem.reschedule" : "poem.update_draft", resource: "poem", resourceId: id } });
    return updated;
  });
  revalidatePath("/"); revalidatePath("/poems"); revalidatePath(`/poems/${existing.slug}`); revalidatePath(`/poems/${data.slug}`);
  redirect(`/admin/poems/${id}`);
}

const collectionSchema = z.object({ title: z.string().trim().min(1).max(120), slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), description: z.string().trim().max(2000) });

export async function createCollectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = collectionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/admin/collections?error=invalid");
  try {
    const collection = await db.$transaction(async (tx) => {
      const created = await tx.collection.create({ data: parsed.data });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "collection.create", resource: "collection", resourceId: created.id } });
      return created;
    });
    revalidatePath("/collections");
    redirect(`/admin/collections?created=${encodeURIComponent(collection.slug)}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/admin/collections?error=slug");
  }
}

export async function setCollectionVisibilityAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const visible = formData.get("visible") === "true";
  if (!id) redirect("/admin/collections");
  await db.$transaction([
    db.collection.update({ where: { id }, data: { isVisible: visible } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: visible ? "collection.show" : "collection.hide", resource: "collection", resourceId: id } }),
  ]);
  revalidatePath("/collections");
  redirect("/admin/collections");
}

export async function deleteCollectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/collections");
  await db.$transaction(async (tx) => {
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "collection.delete", resource: "collection", resourceId: id } });
    await tx.collection.delete({ where: { id } });
  });
  revalidatePath("/collections");
  revalidatePath("/admin/collections");
  redirect("/admin/collections");
}

export async function setPoemStatusAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["ARCHIVED", "TRASH", "DRAFT"]).safeParse(formData.get("status"));
  if (!id || !status.success) redirect("/admin/poems");
  const poem = await db.poem.findUnique({ where: { id } });
  if (!poem) redirect("/admin/poems");
  await db.$transaction([
    db.poem.update({ where: { id }, data: { status: status.data } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: `poem.${status.data.toLowerCase()}`, resource: "poem", resourceId: id } }),
  ]);
  revalidatePath("/"); revalidatePath("/poems"); revalidatePath(`/poems/${poem.slug}`);
  redirect("/admin/poems");
}
