export type AnalyticsHeatmapCell = { weekday: number; hour: number; sessions: bigint | number; activeSeconds: bigint | number };

const weekdays = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function bestHistoricalReadingWindow(cells: AnalyticsHeatmapCell[], minimumTotalSessions = 20, minimumSlotSessions = 5) {
  const totals = cells.reduce((sum, cell) => sum + Math.max(0, Number(cell.sessions) || 0), 0);
  if (totals < minimumTotalSessions) return null;
  const candidates = cells.filter((cell) => cell.weekday >= 1 && cell.weekday <= 7 && cell.hour >= 0 && cell.hour <= 23 && Number(cell.sessions) >= minimumSlotSessions);
  candidates.sort((a, b) => {
    const activeRate = Number(b.activeSeconds) / Number(b.sessions) - Number(a.activeSeconds) / Number(a.sessions);
    return activeRate || Number(b.sessions) - Number(a.sessions) || a.weekday - b.weekday || a.hour - b.hour;
  });
  const top = candidates[0];
  if (!top) return null;
  return {
    weekday: weekdays[top.weekday],
    hour: top.hour,
    sessions: Math.max(0, Number(top.sessions) || 0),
    averageActiveSeconds: Math.round(Math.max(0, Number(top.activeSeconds) || 0) / Number(top.sessions)),
    totalSessions: totals,
  };
}
