import { redirect } from "next/navigation";
import { publicPoemWhere } from "@/lib/poems";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const poems = await db.poem.findMany({ where: publicPoemWhere, select: { slug: true }, orderBy: { publishedAt: "desc" }, take: 100 });
  if (!poems.length) redirect("/poems");
  redirect(`/poems/${poems[Math.floor(Math.random() * poems.length)].slug}`);
}
