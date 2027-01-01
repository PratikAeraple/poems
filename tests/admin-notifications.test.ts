import { test } from "node:test";
import assert from "node:assert/strict";
import type { Prisma } from "@prisma/client";
import { notifyActiveAdministrators } from "../src/lib/admin-notifications";

test("admin notices fan out only generic, internal notifications to active admins", async () => {
  let createInput: Record<string, unknown> | undefined;
  const tx = {
    admin: { findMany: async (args: unknown) => { assert.deepEqual(args, { where: { isActive: true }, select: { id: true } }); return [{ id: "owner-1" }, { id: "developer-2" }]; } },
    adminNotification: { createMany: async (args: Record<string, unknown>) => { createInput = args; return { count: 2 }; } },
  } as unknown as Prisma.TransactionClient;

  await notifyActiveAdministrators(tx, { kind: "private_message", resourceId: "message-1", title: "A new private message is waiting in the inbox.", href: "/admin/messages?status=UNREAD" });

  assert.equal(createInput?.skipDuplicates, true);
  const data = createInput?.data as Array<Record<string, unknown>>;
  assert.deepEqual(data.map((row) => row.adminId), ["owner-1", "developer-2"]);
  assert.equal(data[0].title, "A new private message is waiting in the inbox.");
  assert.equal(data[0].href, "/admin/messages?status=UNREAD");
  assert.equal(Object.hasOwn(data[0], "body"), false);
  assert.equal(Object.hasOwn(data[0], "email"), false);
});

test("admin notice helper rejects external destinations and unsafe resource references", async () => {
  const tx = { admin: { findMany: async () => [] }, adminNotification: { createMany: async () => ({ count: 0 }) } } as unknown as Prisma.TransactionClient;
  await assert.rejects(() => notifyActiveAdministrators(tx, { kind: "pending_comment", resourceId: "ok", title: "Review", href: "https://example.invalid" }), /Invalid administrator notification/);
  await assert.rejects(() => notifyActiveAdministrators(tx, { kind: "pending_comment", resourceId: "../private", title: "Review", href: "/admin/comments" }), /Invalid administrator notification/);
});
