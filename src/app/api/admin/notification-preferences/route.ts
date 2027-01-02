import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readerEmailConfigured } from "@/lib/reader-mail";
import { readBoundedJson } from "@/lib/bounded-json";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers });
  const preference = await db.admin.findUnique({ where: { id: admin.id }, select: { emailNotificationsEnabled: true } });
  return NextResponse.json({ enabled: preference?.emailNotificationsEnabled ?? false, deliveryAvailable: readerEmailConfigured() }, { headers });
}

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers }); }
  const body = await readBoundedJson(request, 512);
  if (!body.ok) return NextResponse.json({ error: "invalid_request" }, { status: 400, headers });
  const parsed = z.object({ enabled: z.boolean() }).strict().safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_preference" }, { status: 400, headers });
  const available = readerEmailConfigured();
  if (parsed.data.enabled && !available) return NextResponse.json({ error: "email_delivery_unavailable" }, { status: 409, headers });
  await db.$transaction(async (tx) => {
    await tx.admin.update({ where: { id: admin.id }, data: { emailNotificationsEnabled: parsed.data.enabled } });
    await tx.auditEvent.create({ data: { adminId: admin.id, action: parsed.data.enabled ? "admin.email_notifications_enable" : "admin.email_notifications_disable", resource: "admin_notification_preference", resourceId: admin.id } });
  });
  return NextResponse.json({ enabled: parsed.data.enabled, deliveryAvailable: available }, { headers });
}
