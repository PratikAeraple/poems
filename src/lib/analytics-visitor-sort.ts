export const analyticsVisitorSortKeys = ["reference", "firstSeenAt", "lastSeenAt", "countryCode", "deviceType", "browser", "operatingSystem"] as const;
export type AnalyticsVisitorSortKey = typeof analyticsVisitorSortKeys[number];

export function parseAnalyticsVisitorSort(sort: string | undefined, direction: string | undefined): { sort: AnalyticsVisitorSortKey; direction: "asc" | "desc" } {
  const safeSort = analyticsVisitorSortKeys.find((key) => key === sort) ?? "lastSeenAt";
  return { sort: safeSort, direction: direction === "asc" ? "asc" : "desc" };
}
