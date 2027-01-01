export function mergeRetainedAndArchived(retained: number, archived: number) {
  return Math.max(0, retained) + Math.max(0, archived);
}

export function uniqueComparisonIsComplete(periodStart: Date, retentionCutoff: Date) {
  return periodStart >= retentionCutoff;
}

/** Returns the immediately preceding window with the same elapsed duration. */
export function previousPeriodWindow(from: Date | null, to: Date) {
  if (!from || !Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime())) return null;
  const duration = to.getTime() - from.getTime();
  if (duration <= 0 || duration > 366 * 24 * 60 * 60 * 1000) return null;
  return { from: new Date(from.getTime() - duration), to: new Date(from.getTime()) };
}

export function percentChange(current: number, previous: number) {
  const safeCurrent = Number.isFinite(current) ? Math.max(0, current) : 0;
  const safePrevious = Number.isFinite(previous) ? Math.max(0, previous) : 0;
  if (safePrevious === 0) return safeCurrent === 0 ? "0%" : "New activity";
  const change = Math.round(((safeCurrent - safePrevious) / safePrevious) * 100);
  return `${change > 0 ? "+" : ""}${change}%`;
}
