export const ANALYTICS_DETAIL_RETENTION_DAYS = 90;
export const MIN_ANALYTICS_DETAIL_RETENTION_DAYS = 7;
export const MAX_ANALYTICS_DETAIL_RETENTION_DAYS = 365;
export const ANALYTICS_SESSION_IDLE_MINUTES = 30;

export function analyticsDetailRetentionDays(value: unknown) {
  return typeof value === "number" && Number.isInteger(value)
    && value >= MIN_ANALYTICS_DETAIL_RETENTION_DAYS && value <= MAX_ANALYTICS_DETAIL_RETENTION_DAYS
    ? value : ANALYTICS_DETAIL_RETENTION_DAYS;
}

export function analyticsRetentionCutoff(now: Date, days = ANALYTICS_DETAIL_RETENTION_DAYS) {
  const boundedDays = analyticsDetailRetentionDays(days);
  return new Date(now.getTime() - boundedDays * 24 * 60 * 60 * 1000);
}

export function analyticsInactivityCutoff(now: Date) {
  return new Date(now.getTime() - ANALYTICS_SESSION_IDLE_MINUTES * 60 * 1000);
}
