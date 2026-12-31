export const ANALYTICS_DETAIL_RETENTION_DAYS = 90;
export const ANALYTICS_SESSION_IDLE_MINUTES = 30;

export function analyticsRetentionCutoff(now: Date) {
  return new Date(now.getTime() - ANALYTICS_DETAIL_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export function analyticsInactivityCutoff(now: Date) {
  return new Date(now.getTime() - ANALYTICS_SESSION_IDLE_MINUTES * 60 * 1000);
}
