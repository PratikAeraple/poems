import { stat, readFile } from "node:fs/promises";
import { z } from "zod";

const backupRecord = z.object({ status: z.literal("verified"), verifiedAt: z.iso.datetime(), file: z.string().regex(/^poems-[0-9]{8}T[0-9]{6}[+-][0-9]{4}\.dump\.enc$/), bytes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), mediaFile: z.string().regex(/^poems-media-[0-9]{8}T[0-9]{6}[+-][0-9]{4}\.tar\.enc$/).optional(), mediaBytes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional() }).strict();
export type VerifiedBackupRecord = z.infer<typeof backupRecord>;

/** Read a tiny, sanitized host-published status record; never reads backup files or keys. */
export async function readVerifiedBackupStatus(path = "/run/poems/backup-status.json"): Promise<VerifiedBackupRecord | null> {
  try {
    const info = await stat(/* turbopackIgnore: true */ path);
    if (!info.isFile() || info.size > 4096) return null;
    const parsed = backupRecord.safeParse(JSON.parse(await readFile(/* turbopackIgnore: true */ path, "utf8")));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

export async function readFreshHeartbeat(path = "/run/poems/scheduler-heartbeat", now = Date.now(), freshnessMs = 90_000): Promise<{ healthy: boolean; lastSeenAt: Date | null }> {
  try {
    const info = await stat(/* turbopackIgnore: true */ path);
    const age = now - info.mtimeMs;
    return { healthy: info.isFile() && age >= -5_000 && age <= freshnessMs, lastSeenAt: info.isFile() ? info.mtime : null };
  } catch { return { healthy: false, lastSeenAt: null }; }
}
