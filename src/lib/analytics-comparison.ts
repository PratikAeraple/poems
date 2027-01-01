export function mergeRetainedAndArchived(retained: number, archived: number) {
  return Math.max(0, retained) + Math.max(0, archived);
}

export function uniqueComparisonIsComplete(periodStart: Date, retentionCutoff: Date) {
  return periodStart >= retentionCutoff;
}
