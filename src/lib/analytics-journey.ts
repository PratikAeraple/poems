export type JourneyRecord = { path: string; title: string; category: string; arrivedAt: Date; activeSeconds: number; elapsedSeconds: number };
export type JourneyStep = JourneyRecord & { order: number; previousPath: string | null; nextPath: string | null };
export type JourneyEdge = { fromPath: string; toPath: string; visits: number };

/** Builds an internal-only chronological path from retained consented page records. */
export function buildInternalJourney(records: readonly JourneyRecord[]): JourneyStep[] {
  return records.map((record, index) => ({
    ...record,
    order: index + 1,
    previousPath: records[index - 1]?.path ?? null,
    nextPath: records[index + 1]?.path ?? null,
  }));
}

/** Counts adjacent internal page opens within a session; never models external navigation. */
export function buildInternalFlows(records: readonly { sessionId: string; path: string; arrivedAt: Date }[], limit = 20): JourneyEdge[] {
  const safeLimit = Number.isSafeInteger(limit) ? Math.max(1, Math.min(100, limit)) : 20;
  const sessions = new Map<string, Array<{ path: string; arrivedAt: Date }>>();
  for (const record of records) {
    const values = sessions.get(record.sessionId) ?? [];
    values.push({ path: record.path, arrivedAt: record.arrivedAt });
    sessions.set(record.sessionId, values);
  }
  const counts = new Map<string, JourneyEdge>();
  for (const pages of sessions.values()) {
    pages.sort((a, b) => a.arrivedAt.getTime() - b.arrivedAt.getTime());
    for (let index = 1; index < pages.length; index += 1) {
      const fromPath = pages[index - 1].path;
      const toPath = pages[index].path;
      if (!fromPath.startsWith("/") || fromPath.startsWith("//") || fromPath.includes("\\") || !toPath.startsWith("/") || toPath.startsWith("//") || toPath.includes("\\")) continue;
      const key = JSON.stringify([fromPath, toPath]);
      const edge = counts.get(key);
      if (edge) edge.visits += 1;
      else counts.set(key, { fromPath, toPath, visits: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.visits - a.visits || a.fromPath.localeCompare(b.fromPath) || a.toPath.localeCompare(b.toPath)).slice(0, safeLimit);
}
