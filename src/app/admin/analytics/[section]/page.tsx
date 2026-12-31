import { AnalyticsSectionPage } from "../section-page";

export const dynamic = "force-dynamic";

export default async function AnalyticsSection({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ range?: string; from?: string; to?: string; q?: string; country?: string; device?: string; browser?: string; online?: string; page?: string }> }) {
  const { section } = await params;
  return <AnalyticsSectionPage section={section} searchParams={searchParams} />;
}
