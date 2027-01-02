const labels: Record<string, string> = {
  scheduled_publish: "Scheduled publishing needs attention",
  analytics_retention: "Analytics maintenance needs attention",
  reader_cleanup: "Reader-account maintenance needs attention",
};

/** A deduplicated, content-free admin notice for a scheduler task failure. */
export function schedulerFailureNotice(task: string, occurredAt: Date) {
  if (!labels[task] || !Number.isFinite(occurredAt.getTime())) return null;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(occurredAt);
  return { kind: "scheduler_failure", resourceId: `scheduler:${task}:${day}`, title: labels[task], href: "/admin/system/health" };
}
