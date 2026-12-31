import { writeFile } from "node:fs/promises";
import { db } from "../src/lib/db";

const heartbeatPath = "/tmp/poems-scheduler-heartbeat";
const intervalMs = 30_000;
let running = true;

process.on("SIGTERM", () => { running = false; });
process.on("SIGINT", () => { running = false; });

async function publishDue() {
  const now = new Date();
  const result = await db.poem.updateMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: now } },
    data: { status: "PUBLISHED", publishedAt: now, scheduledAt: null },
  });
  await writeFile(heartbeatPath, `${now.toISOString()}\n`, { mode: 0o600 });
  if (result.count) console.info(`Scheduled publications released: ${result.count}`);
}

async function main() {
  const once = process.argv.includes("--once");
  try {
    do {
      await publishDue();
      if (once) break;
      await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
    } while (running);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  const kind = error instanceof Error ? error.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "Error" : "Unknown";
  console.error(`Scheduled publication worker failed error_type=${kind}`);
  process.exitCode = 1;
});
