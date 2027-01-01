import { NextResponse } from "next/server";
import { z } from "zod";
import { CARD_FONTS, CARD_TEMPLATES, parseCustomCardTemplates } from "@/lib/poetry-card";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBoundedJson } from "@/lib/bounded-json";

export const dynamic = "force-dynamic";
const settingKey = "poetry-card-templates";
const responseHeaders = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
const templateSchema = z.object({
  id: z.string().regex(/^custom-[a-z0-9-]{6,48}$/),
  name: z.string().trim().min(2).max(40),
  paper: z.string().regex(/^#[0-9a-f]{6}$/i),
  ink: z.string().regex(/^#[0-9a-f]{6}$/i),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  font: z.enum(CARD_FONTS as [string, ...string[]]),
  mark: z.string().refine((value) => CARD_TEMPLATES.some((template) => template.mark === value)),
}).strict();

async function templates() {
  const row = await db.siteSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
  return parseCustomCardTemplates(row?.value);
}

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: responseHeaders });
  return NextResponse.json({ templates: await templates() }, { headers: responseHeaders });
}

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: responseHeaders });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: responseHeaders }); }
  const body = await readBoundedJson(request, 4096);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_template" }, { status: body.reason === "too_large" ? 413 : 400, headers: responseHeaders });
  const inputSchema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("save"), template: templateSchema }).strict(),
    z.object({ action: z.literal("delete"), id: z.string().regex(/^custom-[a-z0-9-]{6,48}$/) }).strict(),
  ]);
  const parsed = inputSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_template" }, { status: 400, headers: responseHeaders });
  const input = parsed.data;

  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('words-by-simran-card-templates-v1', 0))::text`;
    const row = await tx.siteSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
    const saved = parseCustomCardTemplates(row?.value);
    if (input.action === "save") {
      if (saved.some((item) => item.id === input.template.id)) return { error: "template_already_exists" as const };
      if (saved.length >= 30) return { error: "template_limit_reached" as const };
      const next = [...saved, input.template];
      await tx.siteSetting.upsert({ where: { key: settingKey }, create: { key: settingKey, value: next }, update: { value: next } });
      await tx.auditEvent.create({ data: { adminId: admin.id, action: "CREATE_CARD_TEMPLATE", resource: "poetry_card_template", resourceId: input.template.id } });
      return { templates: next };
    }
    if (!saved.some((item) => item.id === input.id)) return { error: "template_not_found" as const };
    const next = saved.filter((item) => item.id !== input.id);
    await tx.siteSetting.upsert({ where: { key: settingKey }, create: { key: settingKey, value: next }, update: { value: next } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: "DELETE_CARD_TEMPLATE", resource: "poetry_card_template", resourceId: input.id } });
    return { templates: next };
  });
  if ("error" in result) {
    const status = result.error === "template_not_found" ? 404 : 409;
    return NextResponse.json({ error: result.error }, { status, headers: responseHeaders });
  }
  return NextResponse.json(result, { headers: responseHeaders });
}
