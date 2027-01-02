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

export type RetentionCohort = {
  week: string;
  mature7d: number;
  returned7d: number;
  mature30d: number;
  returned30d: number;
};

export function cohortReturnRates(cohorts: RetentionCohort[], windowDays: 7 | 30) {
  return cohorts
    .filter((cohort) => cohort.week && Number.isFinite(cohort.mature7d) && Number.isFinite(cohort.returned7d)
      && Number.isFinite(cohort.mature30d) && Number.isFinite(cohort.returned30d))
    .map((cohort) => {
      const mature = windowDays === 7 ? cohort.mature7d : cohort.mature30d;
      const returned = windowDays === 7 ? cohort.returned7d : cohort.returned30d;
      return { label: cohort.week, value: mature > 0 ? Math.max(0, Math.min(100, Math.round(Math.max(0, Math.min(returned, mature)) / mature * 100))) : null };
    })
    .filter((cohort): cohort is { label: string; value: number } => cohort.value !== null)
    .reverse();
}
