import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAdmin, requireSameOrigin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBoundedJson } from "@/lib/bounded-json";
import { safeUtm, sanitizedPath } from "@/lib/analytics-security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "authentication_required" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try { await requireSameOrigin(); } catch { return NextResponse.json({ error: "origin_rejected" }, { status: 403, headers: { "Cache-Control": "private, no-store" } }); }
  const body = await readBoundedJson(request, 2048);
  if (!body.ok) return NextResponse.json({ error: body.reason === "too_large" ? "payload_too_large" : "invalid_campaign" }, { status: body.reason === "too_large" ? 413 : 400, headers: { "Cache-Control": "private, no-store" } });
  const schema = z.object({ name: z.string().trim().min(1).max(120), source: z.string().max(120), medium: z.string().max(120), campaign: z.string().max(120), targetPath: z.string().max(512) }).strict();
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_campaign" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const source = safeUtm(parsed.data.source, 80);
  const medium = safeUtm(parsed.data.medium, 80);
  const campaign = safeUtm(parsed.data.campaign, 120);
  const targetPath = sanitizedPath(parsed.data.targetPath);
  if (!source || !medium || !campaign || !targetPath) return NextResponse.json({ error: "invalid_campaign" }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const saved = await db.analyticsCampaign.create({ data: { name: parsed.data.name, source: source.toLowerCase(), medium, campaign, targetPath, createdBy: admin.id }, select: { id: true, name: true, source: true, medium: true, campaign: true, targetPath: true, createdAt: true } });
  return NextResponse.json(saved, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
