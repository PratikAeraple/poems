export type JourneyRecord = { path: string; title: string; category: string; arrivedAt: Date; activeSeconds: number; elapsedSeconds: number };
export type JourneyStep = JourneyRecord & { order: number; previousPath: string | null; nextPath: string | null };

/** Builds an internal-only chronological path from retained consented page records. */
export function buildInternalJourney(records: readonly JourneyRecord[]): JourneyStep[] {
  return records.map((record, index) => ({
    ...record,
    order: index + 1,
    previousPath: records[index - 1]?.path ?? null,
    nextPath: records[index + 1]?.path ?? null,
  }));
}
