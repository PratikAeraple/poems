import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { poemsDb?: PrismaClient };

export const db =
  globalForPrisma.poemsDb ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.poemsDb = db;
