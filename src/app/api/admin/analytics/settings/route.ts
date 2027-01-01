import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBoundedJson } from "@/lib/bounded-json";
import { MAX_ANALYTICS_DETAIL_RETENTION_DAYS, MIN_ANALYTICS_DETAIL_RETENTION_DAYS } from "@/lib/analytics-retention";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } }); }
  const body = await readBoundedJson(request, 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_settings" }, { status: body.reason === "too_large" ? 413 : 400, headers: { "Cache-Control": "private, no-store" } });
  const schema = z.object({ detailRetentionDays: z.number().int().min(MIN_ANALYTICS_DETAIL_RETENTION_DAYS).max(MAX_ANALYTICS_DETAIL_RETENTION_DAYS) }).strict();
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_settings" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const days = parsed.data.detailRetentionDays;
  const value = days satisfies Prisma.InputJsonValue;
  await db.$transaction([
    db.analyticsSetting.upsert({ where: { key: "detail_retention_days" }, create: { key: "detail_retention_days", value }, update: { value } }),
    db.auditEvent.create({ data: { adminId: admin.id, action: "analytics.retention.updated", resource: "AnalyticsSetting", resourceId: "detail_retention_days", details: { days } } }),
  ]);
  return NextResponse.json({ detailRetentionDays: days }, { headers: { "Cache-Control": "private, no-store" } });
}
