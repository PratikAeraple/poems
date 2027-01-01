/** Parse an optional bounded whole-number filter from an administrator query string. */
export function boundedAnalyticsInteger(value: string | undefined, minimum: number, maximum: number): number | null {
  if (value === undefined || value === "") return null;
  if (!/^\d{1,4}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}
