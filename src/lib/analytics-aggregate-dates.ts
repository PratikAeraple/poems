function torontoCalendarDay(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const date = `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-${parts.find((part) => part.type === "day")?.value}`;
  return new Date(`${date}T00:00:00.000Z`);
}

/** Convert an instant window to inclusive Toronto calendar dates for DATE buckets. */
export function analyticsAggregateDayRange(from: Date | null, to: Date) {
  return { gte: torontoCalendarDay(from ?? new Date(0)), lte: torontoCalendarDay(new Date(to.getTime() - 1)) };
}
