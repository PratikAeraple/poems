import type { Prisma } from "@prisma/client";

export type AdminNotificationInput = {
  kind: "private_message" | "pending_comment" | "pending_guestbook" | "privacy_request";
  resourceId: string;
  title: string;
  href: string;
};

/** Create one privacy-minimal notice for each active administrator in the same transaction as the submission. */
export async function notifyActiveAdministrators(tx: Prisma.TransactionClient, notice: AdminNotificationInput) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(notice.resourceId) || !notice.href.startsWith("/admin/") || notice.href.startsWith("//")) throw new Error("Invalid administrator notification reference");
  const admins = await tx.admin.findMany({ where: { isActive: true }, select: { id: true } });
  if (!admins.length) return;
  await tx.adminNotification.createMany({
    data: admins.map(({ id }) => ({ adminId: id, kind: notice.kind, resourceId: notice.resourceId, title: notice.title.slice(0, 180), href: notice.href.slice(0, 300) })),
    skipDuplicates: true,
  });
}
