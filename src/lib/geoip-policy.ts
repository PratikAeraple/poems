export type GeoDatabaseState = "missing" | "invalid" | "present" | "stale";
export type GeoDatabaseStatus = { state: GeoDatabaseState; updatedAt: string | null; ageDays: number | null };
export type GeoDatabaseFileInfo = { isFile: boolean; size: number; modifiedAt: number };

export function classifyGeoDatabase(file: GeoDatabaseFileInfo | null, now = Date.now()): GeoDatabaseStatus {
  if (!file) return { state: "missing", updatedAt: null, ageDays: null };
  if (!file.isFile || !Number.isFinite(file.size) || file.size < 1 || file.size > 1_000_000_000 || !Number.isFinite(file.modifiedAt)) {
    return { state: "invalid", updatedAt: null, ageDays: null };
  }
  const ageDays = Math.max(0, Math.floor((now - file.modifiedAt) / 86_400_000));
  return { state: ageDays > 45 ? "stale" : "present", updatedAt: new Date(file.modifiedAt).toISOString(), ageDays };
}

export function mayUseGeoDatabase(verifiedProjectOrigin: boolean, cityDatabase: GeoDatabaseState) {
  return verifiedProjectOrigin && cityDatabase === "present";
}
