export type PoemComparisonInput = {
  id: string;
  title: string;
  detailViews: number;
  detailActiveSeconds: number;
  averageScrollPercent: number | null;
  archivedViews: number;
  archivedActiveSeconds: number;
  visibleCompletionEvents: number;
  archivedCompletionEvents: number;
  likes: number;
  approvedComments: number;
  shares: number;
};

export function buildPoemComparisonRow(input: PoemComparisonInput) {
  const views = Math.max(0, input.detailViews) + Math.max(0, input.archivedViews);
  const activeSeconds = Math.max(0, input.detailActiveSeconds) + Math.max(0, input.archivedActiveSeconds);
  const completionEvents = Math.max(0, input.visibleCompletionEvents) + Math.max(0, input.archivedCompletionEvents);
  return {
    ...input,
    views,
    activeSeconds,
    averageActiveSeconds: views ? Math.round(activeSeconds / views) : null,
    completionPercent: views ? Math.min(100, Math.round(completionEvents / views * 100)) : null,
    engagementActions: Math.max(0, input.likes) + Math.max(0, input.approvedComments) + Math.max(0, input.shares),
    engagementPer100Views: views ? Math.round((Math.max(0, input.likes) + Math.max(0, input.approvedComments) + Math.max(0, input.shares)) / views * 100) : null,
  };
}
