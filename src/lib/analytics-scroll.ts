const milestones = [25, 50, 75, 100] as const;
export type ScrollMilestone = typeof milestones[number];

/** Estimate visible document progress; a short page is fully visible even without scrolling. */
export function estimatedScrollPercent(scrollHeight: number, viewportHeight: number, scrollY: number) {
  if (![scrollHeight, viewportHeight, scrollY].every(Number.isFinite) || scrollHeight < 0 || viewportHeight < 0 || scrollY < 0) return 0;
  if (scrollHeight <= viewportHeight) return 100;
  return Math.max(0, Math.min(100, Math.round((scrollY / (scrollHeight - viewportHeight)) * 100)));
}

/** Return every threshold crossed by one scroll update, in order, without repeats. */
export function crossedScrollMilestones(previous: number, current: number): ScrollMilestone[] {
  const from = Number.isFinite(previous) ? Math.max(0, Math.min(100, previous)) : 0;
  const to = Number.isFinite(current) ? Math.max(from, Math.min(100, current)) : from;
  return milestones.filter((milestone) => from < milestone && to >= milestone);
}
