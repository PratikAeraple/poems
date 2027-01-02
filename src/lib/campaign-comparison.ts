export function campaignSessionTrend(current: number, previous: number | null): string {
  const safeCurrent = Number.isFinite(current) ? Math.max(0, Math.trunc(current)) : 0;
  if (previous === null || !Number.isFinite(previous) || previous < 0) return "Comparison unavailable";
  const safePrevious = Math.trunc(previous);
  if (safePrevious === 0) return safeCurrent === 0 ? "No activity in either period" : "New activity this period";
  const change = Math.round(((safeCurrent - safePrevious) / safePrevious) * 100);
  return `${change >= 0 ? "+" : ""}${change}% vs previous period`;
}
