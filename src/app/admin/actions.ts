"use server";

import { createHash } from "node:crypto";
import { unlink } from "node:fs/promises";
import path from "node:path";
import argon2 from "argon2";
import * as OTPAuth from "otpauth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { createSession, requireAdmin, requireSameOrigin, sessionCookieName } from "@/lib/auth";
import { decryptSecret, hashToken } from "@/lib/crypto";
import { sessionCookieSecure } from "@/lib/session-cookie";
import { parseBranding } from "@/lib/branding";
import { getSiteBranding } from "@/lib/branding";
import { mediaFolderSchema } from "@/lib/media-folder";
import { parseAppearance } from "@/lib/appearance";
import { parseContentProtection, parsePoemProtectionOverride } from "@/lib/content-protection";
import { parseRichDocument, plainTextFromRich, richMediaIds, type RichDocument } from "@/lib/rich-content";
import { duplicateBookProjectTitle } from "@/lib/book-project-title";
import { sendReaderEmail } from "@/lib/reader-mail";
import { cookies, headers } from "next/headers";
import { privacyRequestTransitionAllowed } from "@/lib/privacy-request-status";

const loginSchema = z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(1024), code: z.string().regex(/^\d{6}$/) });

export async function loginAction(formData: FormData) {
  await requireSameOrigin();
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password"), code: formData.get("code") });
  if (!parsed.success) redirect("/admin/login?error=invalid");
  const identifier = parsed.data.email.toLowerCase();
  // Match a unique email local part exactly. Both aliases share one throttle.
  let email = identifier;
  if (!identifier.includes("@")) {
    const candidates = await db.admin.findMany({ select: { email: true } });
    const matches = candidates.filter((item) => item.email.split("@")[0].toLowerCase() === identifier);
    if (matches.length === 1) email = matches[0].email;
  }
  const keyHash = createHash("sha256").update(`email:${email}`).digest("hex");
  const now = new Date();
  const throttle = await db.loginThrottle.findUnique({ where: { keyHash } });
  if (throttle?.blockedTo && throttle.blockedTo > now) redirect("/admin/login?error=invalid");
  const admin = email.includes("@") ? await db.admin.findUnique({ where: { email } }) : null;
  let valid = false;
  if (admin?.isActive) {
    try {
      const passwordOk = await argon2.verify(admin.passwordHash, parsed.data.password);
      const branding = await getSiteBranding();
      const totp = new OTPAuth.TOTP({ issuer: branding.siteName, label: email, algorithm: "SHA1", digits: 6, period: 30, secret: decryptSecret(admin.totpSecretCipher) });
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
  const session = await createSession(admin.id, formData.get("remember") === "30");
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

export async function markAdminNotificationsReadAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const rawId = formData.get("id");
  const id = rawId === "all" ? "all" : z.string().min(1).max(32).safeParse(rawId);
  if (id !== "all" && !id.success) redirect("/admin");
  await db.adminNotification.updateMany({
    where: { adminId: admin.id, readAt: null, ...(id === "all" ? {} : { id: id.data }) },
    data: { readAt: new Date() },
  });
  revalidatePath("/admin", "layout");
}

const poemSchema = z.object({
  title: z.string().trim().min(1).max(180),
  slug: z.string().trim().min(1).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  content: z.string().max(60_000),
  contentJson: z.string().max(200_000).optional(),
  language: z.enum(["en", "hi", "mr", "pa", "ur", "hinglish", "other"]),
  writingType: z.enum(["poem", "shayari", "thought", "letter", "story", "quote", "other"]),
  excerpt: z.string().max(320).optional(),
  collectionIds: z.array(z.string().min(1).max(32)).max(40),
  categoryIds: z.array(z.string().min(1).max(32)).max(40),
  tagIds: z.array(z.string().min(1).max(32)).max(80),
  scheduledAt: z.string().optional(),
  intent: z.enum(["draft", "publish", "schedule"]),
});

function parsePoemForm(formData: FormData) {
  const parsed = poemSchema.safeParse({
    ...Object.fromEntries(formData.entries()),
    collectionIds: [...new Set(formData.getAll("collectionIds").map(String))],
    categoryIds: [...new Set(formData.getAll("categoryIds").map(String))],
    tagIds: [...new Set(formData.getAll("tagIds").map(String))],
  });
  if (!parsed.success) return parsed;
  if (!parsed.data.contentJson) return parsed.data.content.trim() ? parsed : { success: false as const };
  try {
    const document = parseRichDocument(JSON.parse(parsed.data.contentJson));
    if (!document) return { success: false as const };
    const content = plainTextFromRich(document);
    if (!content.trim() || content.length > 60_000) return { success: false as const };
    return { success: true as const, data: { ...parsed.data, content, contentJson: JSON.stringify(document) }, document };
  } catch {
    return { success: false as const };
  }
}

async function publicMediaAvailable(document: ReturnType<typeof parseRichDocument>) {
  const ids = document ? richMediaIds(document) : [];
  if (!ids.length) return true;
  return await db.mediaAsset.count({ where: { id: { in: ids }, isPublic: true } }) === ids.length;
}

async function lockAndCheckMediaIds(tx: Prisma.TransactionClient, ids: string[], requirePublic: boolean) {
  const uniqueIds = [...new Set(ids)].sort();
  if (!uniqueIds.length) return true;
  const records = await tx.$queryRaw<{ id: string; isPublic: boolean }[]>`SELECT id, "isPublic" FROM "MediaAsset" WHERE id IN (${Prisma.join(uniqueIds)}) ORDER BY id FOR UPDATE`;
  return records.length === uniqueIds.length && (!requirePublic || records.every((asset) => asset.isPublic));
}

async function lockAndCheckMedia(tx: Prisma.TransactionClient, document: RichDocument | null, requirePublic: boolean) {
  const ids = document ? richMediaIds(document) : [];
  if (!ids.length) return true;
  return lockAndCheckMediaIds(tx, ids, requirePublic);
}

export async function savePoemAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = parsePoemForm(formData);
  if (!parsed.success) redirect("/admin/poems/new?error=invalid");
  const data = parsed.data;
  const document = "document" in parsed ? parsed.document : null;
  const scheduledAt = data.intent === "schedule" ? new Date(data.scheduledAt ?? "") : null;
  if (data.intent === "schedule" && (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())) redirect("/admin/poems/new?error=schedule");
  if (data.collectionIds.length && await db.collection.count({ where: { id: { in: data.collectionIds } } }) !== data.collectionIds.length) redirect("/admin/poems/new?error=collection");
  if (data.categoryIds.length && await db.category.count({ where: { id: { in: data.categoryIds } } }) !== data.categoryIds.length) redirect("/admin/poems/new?error=taxonomy");
  if (data.tagIds.length && await db.tag.count({ where: { id: { in: data.tagIds } } }) !== data.tagIds.length) redirect("/admin/poems/new?error=taxonomy");
  const prior = await db.poem.findUnique({ where: { slug: data.slug } });
  if (prior) redirect("/admin/poems/new?error=slug");
  const status = data.intent === "publish" ? "PUBLISHED" : data.intent === "schedule" ? "SCHEDULED" : "DRAFT";
  if (status !== "DRAFT" && !await publicMediaAvailable(document ?? null)) redirect("/admin/poems/new?error=media");
  const publishedAt = status === "PUBLISHED" ? new Date() : null;
  const revisionContent = document ? JSON.stringify(document) : data.content;
  const digest = createHash("sha256").update(`${data.title}\0${revisionContent}`).digest("hex");
  const poem = await db.$transaction(async (tx) => {
    if (!await lockAndCheckMedia(tx, document ?? null, status !== "DRAFT")) return null;
    const created = await tx.poem.create({ data: { title: data.title, slug: data.slug, content: data.content, ...(document ? { contentJson: document as object } : {}), language: data.language, writingType: data.writingType, excerpt: data.excerpt || null, status, publishedAt, scheduledAt: status === "SCHEDULED" ? scheduledAt : null, collectionLinks: { create: data.collectionIds.map((collectionId) => ({ collectionId })) }, categoryLinks: { create: data.categoryIds.map((categoryId) => ({ categoryId })) }, tagLinks: { create: data.tagIds.map((tagId) => ({ tagId })) } } });
    await tx.poemRevision.create({ data: { poemId: created.id, adminId: admin.id, version: 1, title: data.title, content: data.content, ...(document ? { contentJson: document as object } : {}), sha256: digest } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: status === "PUBLISHED" ? "poem.publish" : status === "SCHEDULED" ? "poem.schedule" : "poem.create_draft", resource: "poem", resourceId: created.id } });
    return created;
  });
  if (!poem) redirect("/admin/poems/new?error=media");
  revalidatePath("/"); revalidatePath("/poems");
  redirect(`/admin/poems/${poem.id}`);
}

export async function updatePoemAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const expectedUpdatedAt = new Date(String(formData.get("expectedUpdatedAt") ?? ""));
  const parsed = parsePoemForm(formData);
  if (!parsed.success || !id || Number.isNaN(expectedUpdatedAt.getTime())) redirect(`/admin/poems/${encodeURIComponent(id)}/edit?error=invalid`);
  const data = parsed.data;
  const document = "document" in parsed ? parsed.document : null;
  const scheduledAt = data.intent === "schedule" ? new Date(data.scheduledAt ?? "") : null;
  if (data.intent === "schedule" && (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())) redirect(`/admin/poems/${id}/edit?error=schedule`);
  if (data.collectionIds.length && await db.collection.count({ where: { id: { in: data.collectionIds } } }) !== data.collectionIds.length) redirect(`/admin/poems/${id}/edit?error=collection`);
  if (data.categoryIds.length && await db.category.count({ where: { id: { in: data.categoryIds } } }) !== data.categoryIds.length) redirect(`/admin/poems/${id}/edit?error=taxonomy`);
  if (data.tagIds.length && await db.tag.count({ where: { id: { in: data.tagIds } } }) !== data.tagIds.length) redirect(`/admin/poems/${id}/edit?error=taxonomy`);
  const existing = await db.poem.findUnique({ where: { id } });
  if (!existing) redirect("/admin/poems?error=missing");
  const collision = await db.poem.findFirst({ where: { slug: data.slug, NOT: { id } } });
  if (collision) redirect(`/admin/poems/${id}/edit?error=slug`);
  const status = data.intent === "publish" ? "PUBLISHED" : data.intent === "schedule" ? "SCHEDULED" : existing.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  if (status !== "DRAFT" && !await publicMediaAvailable(document ?? null)) redirect(`/admin/poems/${id}/edit?error=media`);
  const revisionContent = document ? JSON.stringify(document) : data.content;
  const digest = createHash("sha256").update(`${data.title}\0${revisionContent}`).digest("hex");
  const saved = await db.$transaction(async (tx) => {
    if (!await lockAndCheckMedia(tx, document ?? null, status !== "DRAFT")) return "media" as const;
    const result = await tx.poem.updateMany({ where: { id, updatedAt: expectedUpdatedAt }, data: { title: data.title, slug: data.slug, content: data.content, ...(document ? { contentJson: document as object } : {}), language: data.language, writingType: data.writingType, excerpt: data.excerpt || null, status, publishedAt: status === "PUBLISHED" ? existing.publishedAt ?? new Date() : null, scheduledAt: status === "SCHEDULED" ? scheduledAt : null } });
    if (result.count !== 1) return "conflict" as const;
    await tx.poemCollection.deleteMany({ where: { poemId: id } });
    if (data.collectionIds.length) await tx.poemCollection.createMany({ data: data.collectionIds.map((collectionId) => ({ poemId: id, collectionId })) });
    await tx.poemCategory.deleteMany({ where: { poemId: id } });
    if (data.categoryIds.length) await tx.poemCategory.createMany({ data: data.categoryIds.map((categoryId) => ({ poemId: id, categoryId })) });
    await tx.poemTag.deleteMany({ where: { poemId: id } });
    if (data.tagIds.length) await tx.poemTag.createMany({ data: data.tagIds.map((tagId) => ({ poemId: id, tagId })) });
    const latest = await tx.poemRevision.findFirst({ where: { poemId: id }, orderBy: { version: "desc" } });
    if (latest?.sha256 !== digest) await tx.poemRevision.create({ data: { poemId: id, adminId: admin.id, version: (latest?.version ?? 0) + 1, title: data.title, content: data.content, ...(document ? { contentJson: document as object } : {}), sha256: digest } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: status === "PUBLISHED" ? "poem.update_published" : status === "SCHEDULED" ? "poem.reschedule" : "poem.update_draft", resource: "poem", resourceId: id } });
    return "saved" as const;
  });
  if (saved === "media") redirect(`/admin/poems/${encodeURIComponent(id)}/edit?error=media`);
  if (saved !== "saved") redirect(`/admin/poems/${encodeURIComponent(id)}/edit?error=conflict`);
  revalidatePath("/"); revalidatePath("/poems"); revalidatePath(`/poems/${existing.slug}`); revalidatePath(`/poems/${data.slug}`);
  redirect(`/admin/poems/${id}`);
}

export async function restorePoemRevisionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const revisionId = String(formData.get("revisionId") ?? "");
  const expectedUpdatedAt = new Date(String(formData.get("expectedUpdatedAt") ?? ""));
  if (!id || id.length > 32 || !revisionId || revisionId.length > 32 || Number.isNaN(expectedUpdatedAt.getTime())) redirect("/admin/poems?error=invalid");
  const [poem, revision] = await Promise.all([
    db.poem.findUnique({ where: { id }, select: { id: true, updatedAt: true, slug: true, status: true } }),
    db.poemRevision.findFirst({ where: { id: revisionId, poemId: id } }),
  ]);
  if (!poem || !revision) redirect("/admin/poems?error=missing");
  const document = parseRichDocument(revision.contentJson);
  if ((poem.status === "PUBLISHED" || poem.status === "SCHEDULED") && !await publicMediaAvailable(document)) redirect(`/admin/poems/${id}/revisions/${revisionId}?error=media`);
  const content = document ? plainTextFromRich(document) : revision.content;
  const revisionContent = document ? JSON.stringify(document) : content;
  const digest = createHash("sha256").update(`${revision.title}\0${revisionContent}`).digest("hex");
  const saved = await db.$transaction(async (tx) => {
    if (!await lockAndCheckMedia(tx, document, poem.status === "PUBLISHED" || poem.status === "SCHEDULED")) return "media" as const;
    const update = await tx.poem.updateMany({ where: { id, updatedAt: expectedUpdatedAt }, data: { title: revision.title, content, contentJson: document ? document as object : Prisma.DbNull } });
    if (update.count !== 1) return "conflict" as const;
    const latest = await tx.poemRevision.findFirst({ where: { poemId: id }, orderBy: { version: "desc" }, select: { version: true, sha256: true } });
    const version = (latest?.version ?? 0) + 1;
    if (latest?.sha256 !== digest) await tx.poemRevision.create({ data: { poemId: id, adminId: admin.id, version, title: revision.title, content, contentJson: document ? document as object : Prisma.DbNull, sha256: digest } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "poem.restore_revision", resource: "poem", resourceId: id, details: { sourceVersion: revision.version, createdVersion: latest?.sha256 === digest ? latest.version : version } } });
    return "saved" as const;
  });
  if (saved === "media") redirect(`/admin/poems/${id}/revisions/${revisionId}?error=media`);
  if (saved !== "saved") redirect(`/admin/poems/${id}/revisions/${revisionId}?error=conflict`);
  revalidatePath("/"); revalidatePath("/poems"); revalidatePath(`/poems/${poem.slug}`);
  redirect(`/admin/poems/${id}?restored=${revision.version}`);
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

const categorySchema = z.object({ title: z.string().trim().min(1).max(120), slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), description: z.string().trim().max(2000) });
const tagSchema = z.object({ title: z.string().trim().min(1).max(80), slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) });

export async function createCategoryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/admin/categories?error=invalid");
  try {
    const category = await db.$transaction(async (tx) => {
      const created = await tx.category.create({ data: parsed.data });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "category.create", resource: "category", resourceId: created.id } });
      return created;
    });
    revalidatePath("/categories"); revalidatePath("/poems");
    redirect(`/admin/categories?created=${encodeURIComponent(category.slug)}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/admin/categories?error=slug");
  }
}

export async function updateCategoryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const parsed = categorySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!id.success || !parsed.success) redirect("/admin/categories?error=invalid");
  const prior = await db.category.findUnique({ where: { id: id.data }, select: { slug: true } });
  if (!prior) redirect("/admin/categories?error=missing");
  try {
    await db.$transaction(async (tx) => {
      await tx.category.update({ where: { id: id.data }, data: parsed.data });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "category.update", resource: "category", resourceId: id.data } });
    });
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/admin/categories?error=slug");
  }
  revalidatePath("/categories"); revalidatePath(`/categories/${prior.slug}`); revalidatePath(`/categories/${parsed.data.slug}`); revalidatePath("/poems");
  redirect("/admin/categories?saved=1");
}

export async function setCategoryVisibilityAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const visible = z.enum(["true", "false"]).safeParse(formData.get("visible"));
  if (!id.success || !visible.success) redirect("/admin/categories?error=invalid");
  await db.$transaction([
    db.category.update({ where: { id: id.data }, data: { isVisible: visible.data === "true" } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: visible.data === "true" ? "category.show" : "category.hide", resource: "category", resourceId: id.data } }),
  ]);
  revalidatePath("/categories"); revalidatePath("/poems");
  redirect("/admin/categories");
}

export async function deleteCategoryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/categories?error=invalid");
  await db.$transaction(async (tx) => {
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "category.delete", resource: "category", resourceId: id.data } });
    await tx.category.delete({ where: { id: id.data } });
  });
  revalidatePath("/categories"); revalidatePath("/poems");
  redirect("/admin/categories");
}

export async function createTagAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = tagSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/admin/tags?error=invalid");
  try {
    const tag = await db.$transaction(async (tx) => {
      const created = await tx.tag.create({ data: parsed.data });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "tag.create", resource: "tag", resourceId: created.id } });
      return created;
    });
    revalidatePath("/poems");
    redirect(`/admin/tags?created=${encodeURIComponent(tag.slug)}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/admin/tags?error=slug");
  }
}

export async function updateTagAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const parsed = tagSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!id.success || !parsed.success) redirect("/admin/tags?error=invalid");
  try {
    await db.$transaction(async (tx) => {
      await tx.tag.update({ where: { id: id.data }, data: parsed.data });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "tag.update", resource: "tag", resourceId: id.data } });
    });
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/admin/tags?error=slug");
  }
  revalidatePath("/poems");
  redirect("/admin/tags?saved=1");
}

export async function deleteTagAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/tags?error=invalid");
  await db.$transaction(async (tx) => {
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "tag.delete", resource: "tag", resourceId: id.data } });
    await tx.tag.delete({ where: { id: id.data } });
  });
  revalidatePath("/poems");
  redirect("/admin/tags");
}

export async function moderatePoemCommentAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const status = z.enum(["APPROVED", "REJECTED", "SPAM"]).safeParse(formData.get("status"));
  if (!id.success || !status.success) redirect("/admin/comments?error=invalid");
  const comment = await db.poemComment.findUnique({ where: { id: id.data }, select: { poem: { select: { slug: true } }, parentId: true } });
  if (!comment) redirect("/admin/comments?error=missing");
  const parentUnavailable = await db.$transaction(async (tx) => {
    if (status.data === "APPROVED" && comment.parentId) {
      const locked = await tx.$queryRaw<Array<{ status: string }>>`SELECT "status"::text AS status FROM "PoemComment" WHERE "id" = ${comment.parentId} FOR UPDATE`;
      if (locked[0]?.status !== "APPROVED") return true;
    }
    await tx.poemComment.update({ where: { id: id.data }, data: { status: status.data, moderatedAt: new Date(), moderatedById: admin.id } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: `comment.${status.data.toLowerCase()}`, resource: "poem_comment", resourceId: id.data } });
    return false;
  });
  if (parentUnavailable) redirect("/admin/comments?error=reply-parent");
  revalidatePath("/admin/comments");
  revalidatePath(`/poems/${comment.poem.slug}`);
  redirect("/admin/comments?updated=1");
}

export async function moderateGuestbookEntryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const status = z.enum(["APPROVED", "REJECTED", "SPAM"]).safeParse(formData.get("status"));
  if (!id.success || !status.success) redirect("/admin/guestbook?error=invalid");
  const exists = await db.guestbookEntry.findUnique({ where: { id: id.data }, select: { id: true } });
  if (!exists) redirect("/admin/guestbook?error=missing");
  await db.$transaction(async (tx) => {
    await tx.guestbookEntry.update({ where: { id: id.data }, data: { status: status.data, moderatedAt: new Date(), moderatedById: admin.id } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: `guestbook.${status.data.toLowerCase()}`, resource: "guestbook_entry", resourceId: id.data } });
  });
  revalidatePath("/admin/guestbook");
  revalidatePath("/guestbook");
  redirect("/admin/guestbook?updated=1");
}

export async function setAdminRoleAction(formData: FormData) {
  await requireSameOrigin();
  const actor = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const role = z.enum(["OWNER", "DEVELOPER"]).safeParse(formData.get("role"));
  if (!id || !role.success) redirect("/admin/users?error=invalid");
  if (actor.id === id) redirect("/admin/users?error=self");
  const changed = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(771903241)`;
    const target = await tx.admin.findUnique({ where: { id } });
    if (!target) return "missing" as const;
    if (target.isActive && target.role === "OWNER" && role.data !== "OWNER" && await tx.admin.count({ where: { role: "OWNER", isActive: true } }) <= 1) return "last-owner" as const;
    await tx.admin.update({ where: { id }, data: { role: role.data } });
    await tx.auditEvent.create({ data: { adminId: actor.id, action: "admin.role_change", resource: "admin", resourceId: id, details: { oldRole: target.role, newRole: role.data } } });
    return "updated" as const;
  });
  if (changed !== "updated") redirect(`/admin/users?error=${changed}`);
  revalidatePath("/admin/users");
  redirect("/admin/users?updated=role");
}

export async function setAdminActiveAction(formData: FormData) {
  await requireSameOrigin();
  const actor = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";
  if (!id || !["true", "false"].includes(String(formData.get("active")))) redirect("/admin/users?error=invalid");
  if (actor.id === id && !active) redirect("/admin/users?error=self");
  const changed = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(771903241)`;
    const target = await tx.admin.findUnique({ where: { id } });
    if (!target) return "missing" as const;
    if (!active && target.isActive && target.role === "OWNER" && await tx.admin.count({ where: { role: "OWNER", isActive: true } }) <= 1) return "last-owner" as const;
    await tx.admin.update({ where: { id }, data: { isActive: active } });
    if (!active) await tx.adminSession.updateMany({ where: { adminId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: actor.id, action: active ? "admin.restore" : "admin.disable", resource: "admin", resourceId: id } });
    return "updated" as const;
  });
  if (changed !== "updated") redirect(`/admin/users?error=${changed}`);
  revalidatePath("/admin/users");
  redirect(`/admin/users?updated=${active ? "restored" : "disabled"}`);
}

export async function updateBrandingAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = parseBranding(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/admin/settings?error=invalid");
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({ where: { key: "site-branding" }, create: { key: "site-branding", value: parsed.data }, update: { value: parsed.data } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "site.branding_update", resource: "site-setting", resourceId: "site-branding" } });
  });
  revalidatePath("/", "layout");
  revalidatePath("/about");
  revalidatePath("/copyright");
  revalidatePath("/admin", "layout");
  revalidatePath("/manifest.webmanifest");
  redirect("/admin/settings?saved=1");
}

export async function updateAppearanceAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const colors = (mode: "light" | "dark") => Object.fromEntries(["paper", "surface", "ink", "muted", "line", "accent", "accentSoft"].map((key) => [key, formData.get(`${mode}.${key}`)]));
  const parsed = parseAppearance({ light: colors("light"), dark: colors("dark"), readingWidth: formData.get("readingWidth"), siteWidth: formData.get("siteWidth"), readingFont: formData.get("readingFont"), headingFont: formData.get("headingFont"), readingLineHeight: formData.get("readingLineHeight"), bodyFont: formData.get("bodyFont"), defaultTheme: formData.get("defaultTheme"), homepageLayout: formData.get("homepageLayout") });
  if (!parsed.success) redirect("/admin/settings?appearanceError=invalid");
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({ where: { key: "site-appearance" }, create: { key: "site-appearance", value: parsed.data }, update: { value: parsed.data } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "site.appearance_update", resource: "site-setting", resourceId: "site-appearance" } });
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
  redirect("/admin/settings?appearanceSaved=1");
}

export async function updateContentProtectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const bool = (key: string) => formData.get(key) === "true";
  const parsed = parseContentProtection({
    preset: formData.get("preset"),
    enabled: bool("enabled"),
    disableSelection: bool("disableSelection"),
    blockContextMenu: bool("blockContextMenu"),
    blockCopy: bool("blockCopy"),
    blockDrag: bool("blockDrag"),
    restrictPrinting: bool("restrictPrinting"),
    restrictBrowserSave: bool("restrictBrowserSave"),
    watermarkEnabled: bool("watermarkEnabled"),
    repeatedWatermark: bool("repeatedWatermark"),
    concealWhenHidden: bool("concealWhenHidden"),
    sessionWatermarkEnabled: bool("sessionWatermarkEnabled"),
    logProtectionEvents: bool("logProtectionEvents"),
    watermarkText: formData.get("watermarkText"),
    watermarkOpacity: Number(formData.get("watermarkOpacity")),
    watermarkRotation: Number(formData.get("watermarkRotation")),
    watermarkColor: formData.get("watermarkColor"),
    watermarkFontSize: Number(formData.get("watermarkFontSize")),
    watermarkHorizontalSpacing: Number(formData.get("watermarkHorizontalSpacing")),
    watermarkVerticalSpacing: Number(formData.get("watermarkVerticalSpacing")),
    warningMessage: formData.get("warningMessage"),
  });
  if (!parsed.success) redirect("/admin/settings/content-protection?error=invalid");
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({ where: { key: "content-protection" }, create: { key: "content-protection", value: parsed.data }, update: { value: parsed.data } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "content_protection.update", resource: "site-setting", resourceId: "content-protection", details: { preset: parsed.data.preset } } });
  });
  revalidatePath("/admin/settings/content-protection");
  revalidatePath("/poems", "layout");
  redirect("/admin/settings/content-protection?saved=1");
}

export async function setPrivacyRequestStatusAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["IDENTITY_CHECK", "IDENTITY_VERIFIED", "COMPLETED", "DECLINED"]).safeParse(formData.get("status"));
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id) || !status.success) redirect("/admin/privacy-requests?error=invalid");

  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PrivacyRequest" WHERE "id" = ${id} FOR UPDATE`;
    const request = await tx.privacyRequest.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!request) return "missing" as const;
    if (!privacyRequestTransitionAllowed(request.status, status.data)) return request.status === "COMPLETED" || request.status === "DECLINED" ? "closed" as const : status.data === "COMPLETED" || status.data === "IDENTITY_VERIFIED" ? "verify-first" as const : "invalid-transition" as const;
    await tx.privacyRequest.update({ where: { id }, data: { status: status.data } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: `privacy_request.${status.data.toLowerCase()}`, resource: "privacy_request", resourceId: id } });
    return "updated" as const;
  });
  if (result !== "updated") redirect(`/admin/privacy-requests?error=${result}`);
  revalidatePath("/admin/privacy-requests");
  redirect(`/admin/privacy-requests?status=${status.data}&updated=1`);
}

export async function updatePoemProtectionOverrideAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 32) redirect("/admin/poems");
  const poem = await db.poem.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!poem) redirect("/admin/poems");
  const mode = z.enum(["inherit", "custom"]).safeParse(formData.get("mode"));
  if (!mode.success) redirect(`/admin/poems/${id}/edit?error=protection`);
  const next = mode.data === "inherit" ? null : {
    enabled: formData.get("enabled") === "true",
    disableSelection: formData.get("disableSelection") === "true",
    blockContextMenu: formData.get("blockContextMenu") === "true",
    blockCopy: formData.get("blockCopy") === "true",
    blockDrag: formData.get("blockDrag") === "true",
    restrictPrinting: formData.get("restrictPrinting") === "true",
    restrictBrowserSave: formData.get("restrictBrowserSave") === "true",
    watermarkEnabled: formData.get("watermarkEnabled") === "true",
    repeatedWatermark: formData.get("repeatedWatermark") === "true",
    watermarkText: String(formData.get("watermarkText") ?? "").trim(),
    watermarkOpacity: Number(formData.get("watermarkOpacity")),
    watermarkRotation: Number(formData.get("watermarkRotation")),
    watermarkColor: String(formData.get("watermarkColor") ?? ""),
    watermarkFontSize: Number(formData.get("watermarkFontSize")),
    watermarkHorizontalSpacing: Number(formData.get("watermarkHorizontalSpacing")),
    watermarkVerticalSpacing: Number(formData.get("watermarkVerticalSpacing")),
    warningMessage: String(formData.get("warningMessage") ?? "").trim(),
    concealWhenHidden: formData.get("concealWhenHidden") === "true",
    sessionWatermarkEnabled: formData.get("sessionWatermarkEnabled") === "true",
  };
  const parsed = next === null ? null : parsePoemProtectionOverride(next);
  if (parsed && !parsed.success) redirect(`/admin/poems/${id}/edit?error=protection`);
  await db.$transaction(async (tx) => {
    await tx.poem.update({ where: { id }, data: { protectionOverride: parsed?.success ? parsed.data : Prisma.DbNull } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "poem.protection_override_update", resource: "poem", resourceId: id, details: { mode: mode.data } } });
  });
  revalidatePath(`/poems/${poem.slug}`);
  revalidatePath(`/admin/poems/${id}/edit`);
  redirect(`/admin/poems/${id}/edit?protection=saved`);
}

export async function updateMediaAssetAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = z.object({ id: z.string().min(1).max(32), altText: z.string().trim().max(300), caption: z.string().trim().max(500), folder: mediaFolderSchema, isPublic: z.enum(["true", "false"]) }).safeParse({
    id: formData.get("id"), altText: formData.get("altText"), caption: formData.get("caption"), folder: formData.get("folder"), isPublic: formData.get("isPublic"),
  });
  if (!parsed.success) redirect("/admin/media?error=invalid");
  const result = await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "MediaAsset" WHERE id = ${parsed.data.id} FOR UPDATE`;
    if (!locked.length) return "missing" as const;
    if (parsed.data.isPublic === "false") {
      const usage = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "Poem" WHERE status IN ('PUBLISHED', 'SCHEDULED') AND "contentJson"::text LIKE ${`%/api/media/${parsed.data.id}%`}`;
      const bookUsage = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "BookEntry" WHERE "contentJson"::text LIKE ${`%/api/media/${parsed.data.id}%`}`;
      if (Number(usage[0]?.count ?? 0) > 0 || Number(bookUsage[0]?.count ?? 0) > 0) return "in-use" as const;
    }
    await tx.mediaAsset.update({ where: { id: parsed.data.id }, data: { altText: parsed.data.altText, caption: parsed.data.caption, folder: parsed.data.folder, isPublic: parsed.data.isPublic === "true" } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "media.metadata_update", resource: "media", resourceId: parsed.data.id, details: { public: parsed.data.isPublic === "true", folderAssigned: Boolean(parsed.data.folder) } } });
    return "saved" as const;
  });
  if (result === "in-use") redirect("/admin/media?error=in-use");
  if (result !== "saved") redirect("/admin/media?error=missing");
  revalidatePath("/admin/media");
  revalidatePath("/api/media/" + parsed.data.id);
  redirect("/admin/media?saved=1");
}

export async function deleteMediaAssetAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = z.string().min(1).max(32).safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/media?error=invalid");
  const result = await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; storedName: string; sizeBytes: number }[]>`SELECT id, "storedName", "sizeBytes" FROM "MediaAsset" WHERE id = ${parsed.data} FOR UPDATE`;
    const asset = rows[0];
    if (!asset) return { kind: "missing" as const };
    const poems = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "Poem" WHERE "contentJson"::text LIKE '%' || '/api/media/' || ${asset.id} || '%'`;
    const revisions = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "PoemRevision" WHERE "contentJson"::text LIKE '%' || '/api/media/' || ${asset.id} || '%'`;
    const bookEntries = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "BookEntry" WHERE "contentJson"::text LIKE '%' || '/api/media/' || ${asset.id} || '%'`;
    if (Number(poems[0]?.count ?? 0) || Number(revisions[0]?.count ?? 0) || Number(bookEntries[0]?.count ?? 0)) return { kind: "in-use" as const };
    await tx.mediaAsset.delete({ where: { id: asset.id } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "media.delete", resource: "media", resourceId: asset.id, details: { bytes: asset.sizeBytes } } });
    return { kind: "deleted" as const, storedName: asset.storedName, id: asset.id };
  });
  if (result.kind === "in-use") redirect("/admin/media?error=delete-in-use");
  if (result.kind !== "deleted") redirect("/admin/media?error=missing");
  const mediaRoot = path.resolve(/* turbopackIgnore: true */ process.env.POEMS_MEDIA_ROOT ?? "/app/media");
  const storedName = path.basename(result.storedName);
  let cleanupPending = false;
  if (storedName !== result.storedName || !/^[0-9a-f-]{36}\.(?:png|jpg|webp)$/i.test(storedName)) {
    cleanupPending = true;
  } else {
    try { await unlink(path.join(/* turbopackIgnore: true */ mediaRoot, storedName)); }
    catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) cleanupPending = true; }
  }
  if (cleanupPending) console.error("Media file cleanup pending after database deletion", { assetId: result.id });
  revalidatePath("/admin/media");
  redirect(cleanupPending ? "/admin/media?deleted=1&cleanup=pending" : "/admin/media?deleted=1");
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

const bookProjectSchema = z.object({
  title: z.string().trim().min(1).max(180),
  subtitle: z.string().trim().max(240),
  trimSize: z.enum(["5x8", "5.5x8.5", "6x9", "A5"]),
  dedication: z.string().max(4000),
  preface: z.string().max(12_000),
  acknowledgements: z.string().max(8_000),
  copyrightNotice: z.string().max(2_000),
  biography: z.string().max(8000),
});

export async function createBookProjectAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const parsed = bookProjectSchema.safeParse({ title: formData.get("title"), subtitle: formData.get("subtitle") ?? "", trimSize: formData.get("trimSize"), dedication: formData.get("dedication") ?? "", preface: formData.get("preface") ?? "", acknowledgements: formData.get("acknowledgements") ?? "", copyrightNotice: formData.get("copyrightNotice") ?? "", biography: formData.get("biography") ?? "" });
  const poemIds = [...new Set(formData.getAll("poemIds").map(String))];
  if (!parsed.success || poemIds.length < 1 || poemIds.length > 100 || poemIds.some((id) => id.length > 32)) redirect("/admin/publishing/books?error=invalid");
  const poems = await db.poem.findMany({ where: { id: { in: poemIds }, status: { not: "TRASH" } }, select: { id: true, title: true, content: true, contentJson: true, language: true }, orderBy: { updatedAt: "desc" } });
  if (poems.length !== poemIds.length || poems.reduce((total, poem) => total + poem.content.length, 0) > 1_000_000) redirect("/admin/publishing/books?error=selection");
  const branding = await getSiteBranding();
  const project = await db.$transaction(async (tx) => {
    const imageIds = poems.flatMap((poem) => { const document = parseRichDocument(poem.contentJson); return document ? richMediaIds(document) : []; });
    if (!await lockAndCheckMediaIds(tx, imageIds, false)) return null;
    const created = await tx.bookProject.create({ data: {
      ...parsed.data,
      authorName: branding.authorName,
      sections: { create: { title: "Chapter 1", sortOrder: 0, entries: { create: poems.map((poem, index) => ({ sourcePoemId: poem.id, title: poem.title, content: poem.content, contentJson: poem.contentJson ?? Prisma.DbNull, language: poem.language, sortOrder: index, startOnNewPage: true })) } } },
    } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.create", resource: "book_project", resourceId: created.id, details: { entries: poems.length } } });
    return created;
  });
  if (!project) redirect("/admin/publishing/books?error=media");
  revalidatePath("/admin/publishing/books");
  redirect(`/admin/publishing/books/${project.id}?created=1`);
}

export async function duplicateBookProjectAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/publishing/books?error=invalid");
  const copy = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${id.data} FOR UPDATE`;
    const source = await tx.bookProject.findUnique({ where: { id: id.data }, include: { sections: { orderBy: { sortOrder: "asc" }, include: { entries: { orderBy: { sortOrder: "asc" } } } } } });
    if (!source) return null;
    const entries = source.sections.flatMap((section) => section.entries);
    if (source.sections.length > 50 || entries.length > 500 || entries.reduce((sum, entry) => sum + entry.content.length, 0) > 2_000_000) return null;
    const imageIds = entries.flatMap((entry) => { const document = parseRichDocument(entry.contentJson); return document ? richMediaIds(document) : []; });
    if (!await lockAndCheckMediaIds(tx, imageIds, false)) return null;
    const created = await tx.bookProject.create({ data: {
      title: duplicateBookProjectTitle(source.title), subtitle: source.subtitle, authorName: source.authorName,
      trimSize: source.trimSize, dedication: source.dedication, preface: source.preface, acknowledgements: source.acknowledgements, copyrightNotice: source.copyrightNotice, biography: source.biography,
      sections: { create: source.sections.map((section) => ({
        title: section.title, sortOrder: section.sortOrder,
        entries: { create: section.entries.map((entry) => ({
          sourcePoemId: entry.sourcePoemId, title: entry.title, content: entry.content,
          contentJson: entry.contentJson ?? Prisma.DbNull, language: entry.language,
          sortOrder: entry.sortOrder, startOnNewPage: entry.startOnNewPage,
        })) },
      })) },
    } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.duplicate", resource: "book_project", resourceId: created.id, details: { sourceProjectId: source.id, sections: source.sections.length, entries: entries.length } } });
    return created;
  });
  if (!copy) redirect(`/admin/publishing/books?error=duplicate`);
  revalidatePath("/admin/publishing/books");
  redirect(`/admin/publishing/books/${copy.id}?duplicated=1`);
}

export async function updateBookProjectAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const expectedUpdatedAt = new Date(String(formData.get("expectedUpdatedAt") ?? ""));
  const parsed = bookProjectSchema.safeParse({ title: formData.get("title"), subtitle: formData.get("subtitle") ?? "", trimSize: formData.get("trimSize"), dedication: formData.get("dedication") ?? "", preface: formData.get("preface") ?? "", acknowledgements: formData.get("acknowledgements") ?? "", copyrightNotice: formData.get("copyrightNotice") ?? "", biography: formData.get("biography") ?? "" });
  if (!id.success || !parsed.success || Number.isNaN(expectedUpdatedAt.getTime())) redirect("/admin/publishing/books?error=invalid");
  const saved = await db.$transaction(async (tx) => {
    const update = await tx.bookProject.updateMany({ where: { id: id.data, updatedAt: expectedUpdatedAt }, data: parsed.data });
    if (!update.count) return false;
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.update", resource: "book_project", resourceId: id.data } });
    return true;
  });
  if (!saved) redirect(`/admin/publishing/books/${id.data}?error=conflict`);
  revalidatePath("/admin/publishing/books");
  revalidatePath(`/admin/publishing/books/${id.data}`);
  redirect(`/admin/publishing/books/${id.data}?saved=1`);
}

export async function createBookSectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const projectId = z.string().min(1).max(32).safeParse(formData.get("projectId"));
  const title = z.string().trim().min(1).max(180).safeParse(formData.get("title"));
  if (!projectId.success || !title.success) redirect("/admin/publishing/books?error=invalid");
  const project = await db.bookProject.findUnique({ where: { id: projectId.data }, select: { id: true } });
  if (!project) redirect("/admin/publishing/books");
  const created = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${project.id} FOR UPDATE`;
    const count = await tx.bookSection.count({ where: { projectId: project.id } });
    if (count >= 50) return false;
    await tx.bookSection.create({ data: { projectId: project.id, title: title.data, sortOrder: count } });
    await tx.bookProject.update({ where: { id: project.id }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.section_create", resource: "book_project", resourceId: project.id } });
    return true;
  });
  if (!created) redirect(`/admin/publishing/books/${project.id}?error=section-limit`);
  revalidatePath(`/admin/publishing/books/${project.id}`);
  redirect(`/admin/publishing/books/${project.id}?section=created`);
}

export async function renameBookSectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const sectionId = z.string().min(1).max(32).safeParse(formData.get("sectionId"));
  const title = z.string().trim().min(1).max(180).safeParse(formData.get("title"));
  if (!sectionId.success || !title.success) redirect("/admin/publishing/books");
  const projectId = await db.$transaction(async (tx) => {
    const section = await tx.bookSection.findUnique({ where: { id: sectionId.data }, select: { id: true, projectId: true } });
    if (!section) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${section.projectId} FOR UPDATE`;
    const saved = await tx.bookSection.updateMany({ where: { id: section.id, projectId: section.projectId }, data: { title: title.data } });
    if (saved.count !== 1) return null;
    await tx.bookProject.update({ where: { id: section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.section_rename", resource: "book_project", resourceId: section.projectId } });
    return section.projectId;
  });
  if (!projectId) redirect("/admin/publishing/books");
  revalidatePath(`/admin/publishing/books/${projectId}`);
  redirect(`/admin/publishing/books/${projectId}?section=renamed`);
}

export async function moveBookSectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const sectionId = z.string().min(1).max(32).safeParse(formData.get("sectionId"));
  const direction = z.enum(["up", "down"]).safeParse(formData.get("direction"));
  if (!sectionId.success || !direction.success) redirect("/admin/publishing/books");
  const projectId = await db.$transaction(async (tx) => {
    const section = await tx.bookSection.findUnique({ where: { id: sectionId.data }, select: { id: true, projectId: true } });
    if (!section) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${section.projectId} FOR UPDATE`;
    const sections = await tx.bookSection.findMany({ where: { projectId: section.projectId }, orderBy: { sortOrder: "asc" }, select: { id: true, sortOrder: true } });
    const index = sections.findIndex((item) => item.id === section.id);
    const nextIndex = index + (direction.data === "up" ? -1 : 1);
    if (index < 0 || nextIndex < 0 || nextIndex >= sections.length) return section.projectId;
    const current = sections[index]; const next = sections[nextIndex];
    await tx.bookSection.update({ where: { id: current.id }, data: { sortOrder: next.sortOrder } });
    await tx.bookSection.update({ where: { id: next.id }, data: { sortOrder: current.sortOrder } });
    await tx.bookProject.update({ where: { id: section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.section_reorder", resource: "book_project", resourceId: section.projectId } });
    return section.projectId;
  });
  if (!projectId) redirect("/admin/publishing/books");
  revalidatePath(`/admin/publishing/books/${projectId}`);
  redirect(`/admin/publishing/books/${projectId}`);
}

export async function moveBookEntryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const entryId = z.string().min(1).max(32).safeParse(formData.get("entryId"));
  const direction = z.enum(["up", "down"]).safeParse(formData.get("direction"));
  if (!entryId.success || !direction.success) redirect("/admin/publishing/books");
  const projectId = await db.$transaction(async (tx) => {
    const entry = await tx.bookEntry.findUnique({ where: { id: entryId.data }, select: { id: true, sortOrder: true, sectionId: true, section: { select: { projectId: true } } } });
    if (!entry) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${entry.section.projectId} FOR UPDATE`;
    const entries = await tx.bookEntry.findMany({ where: { sectionId: entry.sectionId }, orderBy: { sortOrder: "asc" }, select: { id: true, sortOrder: true } });
    const index = entries.findIndex((item) => item.id === entry.id);
    const nextIndex = index + (direction.data === "up" ? -1 : 1);
    if (index < 0 || nextIndex < 0 || nextIndex >= entries.length) return entry.section.projectId;
    const current = entries[index]; const next = entries[nextIndex];
    await tx.bookEntry.update({ where: { id: current.id }, data: { sortOrder: next.sortOrder } });
    await tx.bookEntry.update({ where: { id: next.id }, data: { sortOrder: current.sortOrder } });
    await tx.bookProject.update({ where: { id: entry.section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.entry_reorder", resource: "book_project", resourceId: entry.section.projectId } });
    return entry.section.projectId;
  });
  if (!projectId) redirect("/admin/publishing/books");
  revalidatePath(`/admin/publishing/books/${projectId}`);
  redirect(`/admin/publishing/books/${projectId}`);
}

export async function reorderBookEntryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const entryId = z.string().min(1).max(32).safeParse(formData.get("entryId"));
  const targetEntryId = z.string().min(1).max(32).safeParse(formData.get("targetEntryId"));
  if (!entryId.success || !targetEntryId.success || entryId.data === targetEntryId.data) redirect("/admin/publishing/books");
  const projectId = await db.$transaction(async (tx) => {
    const initial = await tx.bookEntry.findUnique({ where: { id: entryId.data }, select: { section: { select: { projectId: true } } } });
    if (!initial) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${initial.section.projectId} FOR UPDATE`;
    const [entry, target] = await Promise.all([
      tx.bookEntry.findUnique({ where: { id: entryId.data }, select: { id: true, sectionId: true, section: { select: { projectId: true } } } }),
      tx.bookEntry.findUnique({ where: { id: targetEntryId.data }, select: { id: true, sectionId: true } }),
    ]);
    if (!entry || entry.section.projectId !== initial.section.projectId || !target || target.sectionId !== entry.sectionId) return null;
    const entries = await tx.bookEntry.findMany({ where: { sectionId: entry.sectionId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
    if (entries.length > 500) return null;
    const sourceIndex = entries.findIndex((item) => item.id === entry.id);
    const targetIndex = entries.findIndex((item) => item.id === target.id);
    if (sourceIndex < 0 || targetIndex < 0) return null;
    const [moving] = entries.splice(sourceIndex, 1);
    entries.splice(targetIndex, 0, moving);
    for (const [sortOrder, item] of entries.entries()) {
      await tx.bookEntry.update({ where: { id: item.id }, data: { sortOrder } });
    }
    await tx.bookProject.update({ where: { id: initial.section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.entry_reorder", resource: "book_project", resourceId: initial.section.projectId, details: { entries: entries.length, method: "drag" } } });
    return initial.section.projectId;
  });
  if (!projectId) redirect("/admin/publishing/books?error=order");
  revalidatePath(`/admin/publishing/books/${projectId}`);
  redirect(`/admin/publishing/books/${projectId}?order=saved`);
}

export async function moveBookEntryToSectionAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const entryId = z.string().min(1).max(32).safeParse(formData.get("entryId"));
  const targetSectionId = z.string().min(1).max(32).safeParse(formData.get("targetSectionId"));
  if (!entryId.success || !targetSectionId.success) redirect("/admin/publishing/books");
  const result = await db.$transaction(async (tx) => {
    const entry = await tx.bookEntry.findUnique({ where: { id: entryId.data }, select: { id: true, sectionId: true, section: { select: { projectId: true } } } });
    if (!entry) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${entry.section.projectId} FOR UPDATE`;
    const current = await tx.bookEntry.findUnique({ where: { id: entry.id }, select: { id: true, sectionId: true } });
    if (!current) return null;
    const target = await tx.bookSection.findFirst({ where: { id: targetSectionId.data, projectId: entry.section.projectId }, select: { id: true } });
    if (!target) return "invalid" as const;
    if (target.id === current.sectionId) return entry.section.projectId;
    const sortOrder = await tx.bookEntry.count({ where: { sectionId: target.id } });
    await tx.bookEntry.update({ where: { id: current.id }, data: { sectionId: target.id, sortOrder } });
    await tx.bookProject.update({ where: { id: entry.section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.entry_move_section", resource: "book_project", resourceId: entry.section.projectId } });
    return entry.section.projectId;
  });
  if (result === null) redirect("/admin/publishing/books");
  if (result === "invalid") redirect("/admin/publishing/books?error=chapter");
  revalidatePath(`/admin/publishing/books/${result}`);
  redirect(`/admin/publishing/books/${result}`);
}

export async function addBookEntryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const sectionId = z.string().min(1).max(32).safeParse(formData.get("sectionId"));
  const poemId = z.string().min(1).max(32).safeParse(formData.get("poemId"));
  if (!sectionId.success || !poemId.success) redirect("/admin/publishing/books");
  const result = await db.$transaction(async (tx) => {
    const section = await tx.bookSection.findUnique({ where: { id: sectionId.data }, select: { id: true, projectId: true } });
    if (!section) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${section.projectId} FOR UPDATE`;
    const [poem, countRows, sectionCount] = await Promise.all([
      tx.poem.findFirst({ where: { id: poemId.data, status: { not: "TRASH" } }, select: { id: true, title: true, content: true, contentJson: true, language: true } }),
      tx.$queryRaw<Array<{ total: bigint }>>`SELECT COALESCE(SUM(char_length(e.content)), 0)::bigint AS total FROM "BookEntry" e JOIN "BookSection" s ON s.id = e."sectionId" WHERE s."projectId" = ${section.projectId}`,
      tx.bookEntry.count({ where: { sectionId: section.id } }),
    ]);
    if (!poem) return { status: "missing" as const, projectId: section.projectId };
    const document = parseRichDocument(poem.contentJson);
    if (!await lockAndCheckMediaIds(tx, document ? richMediaIds(document) : [], false)) return { status: "media" as const, projectId: section.projectId };
    const total = Number(countRows[0]?.total ?? 0);
    if (total + poem.content.length > 2_000_000 || await tx.bookEntry.count({ where: { section: { projectId: section.projectId } } }) >= 500) return { status: "limit" as const, projectId: section.projectId };
    await tx.bookEntry.create({ data: { sectionId: section.id, sourcePoemId: poem.id, title: poem.title, content: poem.content, contentJson: poem.contentJson ?? Prisma.DbNull, language: poem.language, sortOrder: sectionCount, startOnNewPage: true } });
    await tx.bookProject.update({ where: { id: section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.entry_add", resource: "book_project", resourceId: section.projectId } });
    return { status: "added" as const, projectId: section.projectId };
  });
  if (!result) redirect("/admin/publishing/books");
  if (result.status === "missing") redirect(`/admin/publishing/books/${result.projectId}?error=poem`);
  if (result.status === "media") redirect(`/admin/publishing/books/${result.projectId}?error=media`);
  if (result.status === "limit") redirect(`/admin/publishing/books/${result.projectId}?error=entry-limit`);
  revalidatePath(`/admin/publishing/books/${result.projectId}`);
  redirect(`/admin/publishing/books/${result.projectId}?entry=added`);
}

export async function removeBookEntryAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const entryId = z.string().min(1).max(32).safeParse(formData.get("entryId"));
  if (!entryId.success) redirect("/admin/publishing/books");
  const projectId = await db.$transaction(async (tx) => {
    const entry = await tx.bookEntry.findUnique({ where: { id: entryId.data }, select: { id: true, sectionId: true, section: { select: { projectId: true } } } });
    if (!entry) return null;
    await tx.$queryRaw`SELECT id FROM "BookProject" WHERE id = ${entry.section.projectId} FOR UPDATE`;
    const current = await tx.bookEntry.findUnique({ where: { id: entry.id }, select: { id: true, sectionId: true } });
    if (!current) return null;
    await tx.bookEntry.delete({ where: { id: current.id } });
    const remaining = await tx.bookEntry.findMany({ where: { sectionId: current.sectionId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
    for (const [sortOrder, item] of remaining.entries()) await tx.bookEntry.update({ where: { id: item.id }, data: { sortOrder } });
    await tx.bookProject.update({ where: { id: entry.section.projectId }, data: { updatedAt: new Date() } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "book.entry_remove", resource: "book_project", resourceId: entry.section.projectId } });
    return entry.section.projectId;
  });
  if (!projectId) redirect("/admin/publishing/books");
  revalidatePath(`/admin/publishing/books/${projectId}`);
  redirect(`/admin/publishing/books/${projectId}?entry=removed`);
}

export async function setBookEntryPageBreakAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("entryId"));
  if (!id.success) redirect("/admin/publishing/books");
  const entry = await db.bookEntry.findUnique({ where: { id: id.data }, select: { id: true, startOnNewPage: true, section: { select: { projectId: true } } } });
  if (!entry) redirect("/admin/publishing/books");
  await db.$transaction([
    db.bookEntry.update({ where: { id: entry.id }, data: { startOnNewPage: !entry.startOnNewPage } }),
    db.bookProject.update({ where: { id: entry.section.projectId }, data: { updatedAt: new Date() } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: "book.entry_page_break", resource: "book_project", resourceId: entry.section.projectId } }),
  ]);
  revalidatePath(`/admin/publishing/books/${entry.section.projectId}`);
  redirect(`/admin/publishing/books/${entry.section.projectId}`);
}

export async function setBookArchivedAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const archived = z.enum(["true", "false"]).safeParse(formData.get("archived"));
  if (!id.success || !archived.success) redirect("/admin/publishing/books");
  await db.$transaction([
    db.bookProject.update({ where: { id: id.data }, data: { archivedAt: archived.data === "true" ? new Date() : null } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: archived.data === "true" ? "book.archive" : "book.restore", resource: "book_project", resourceId: id.data } }),
  ]);
  revalidatePath("/admin/publishing/books");
  revalidatePath(`/admin/publishing/books/${id.data}`);
  redirect("/admin/publishing/books");
}

export async function setPrivateMessageStatusAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const status = z.enum(["UNREAD", "READ", "ARCHIVED", "SPAM"]).safeParse(formData.get("status"));
  if (!id.success || !status.success) redirect("/admin/messages?error=invalid");
  const message = await db.privateMessage.findUnique({ where: { id: id.data }, select: { id: true } });
  if (!message) redirect("/admin/messages?error=missing");
  const now = new Date();
  await db.$transaction([
    db.privateMessage.update({ where: { id: message.id }, data: { status: status.data, readAt: status.data === "READ" ? now : null, archivedAt: status.data === "ARCHIVED" ? now : null } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: `private_message.${status.data.toLowerCase()}`, resource: "private_message", resourceId: message.id } }),
  ]);
  revalidatePath("/admin/messages");
  redirect(`/admin/messages?status=${status.data}&updated=1`);
}

export async function sendPrivateMessageReplyAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  const reply = z.string().trim().min(1).max(20_000).refine((value) => !/[\u0000]/u.test(value)).safeParse(formData.get("reply"));
  if (!id.success || !reply.success) redirect("/admin/messages?error=reply");
  const message = await db.privateMessage.findUnique({ where: { id: id.data }, select: { id: true, email: true, subject: true } });
  if (!message) redirect("/admin/messages?error=missing");
  try {
    const branding = await getSiteBranding();
    const subject = `Re: ${message.subject.replace(/[\r\n]+/gu, " ").slice(0, 180)}`;
    await sendReaderEmail(message.email, subject, `${reply.data}\n\n— ${branding.authorName}\n${branding.siteName}\nhttps://poems.brutehack.com`);
  } catch {
    await db.auditEvent.create({ data: { adminId: admin.id, action: "private_message.reply_failed", resource: "private_message", resourceId: message.id } });
    redirect("/admin/messages?error=delivery");
  }
  await db.auditEvent.create({ data: { adminId: admin.id, action: "private_message.reply_sent", resource: "private_message", resourceId: message.id } });
  revalidatePath("/admin/messages");
  redirect("/admin/messages?status=ALL&replySent=1");
}

export async function deletePrivateMessageAction(formData: FormData) {
  await requireSameOrigin();
  const admin = await requireAdmin();
  const id = z.string().min(1).max(32).safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/messages?error=invalid");
  const message = await db.privateMessage.findUnique({ where: { id: id.data }, select: { id: true } });
  if (!message) redirect("/admin/messages?error=missing");
  await db.$transaction([
    db.privateMessage.delete({ where: { id: message.id } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: "private_message.deleted", resource: "private_message", resourceId: message.id } }),
  ]);
  revalidatePath("/admin/messages");
  redirect("/admin/messages?deleted=1");
}
