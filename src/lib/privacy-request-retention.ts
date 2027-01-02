export const PRIVACY_REQUEST_CLOSED_RETENTION_DAYS = 180;

export function closedPrivacyRequestCutoff(now: Date, retentionDays = PRIVACY_REQUEST_CLOSED_RETENTION_DAYS) {
  const boundedDays = Number.isInteger(retentionDays) ? Math.min(3650, Math.max(1, retentionDays)) : PRIVACY_REQUEST_CLOSED_RETENTION_DAYS;
  return new Date(now.getTime() - boundedDays * 24 * 60 * 60_000);
}
