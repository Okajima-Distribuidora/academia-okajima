"use client";
import { useQuery } from "@tanstack/react-query";
import type { LibraryAnalyticsReport } from "@/lib/library/analytics-contracts";
import { apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";
import type { AnalyticsPeriod } from "@/lib/studio/stats/analytics-contracts";

export function useLibraryAnalytics(
  id: number,
  period: AnalyticsPeriod,
  page: number,
  initialData?: LibraryAnalyticsReport,
) {
  return useQuery({
    queryKey: queryKeys.library.analytics(id, period, page),
    queryFn: ({ signal }) =>
      apiRequest<LibraryAnalyticsReport>(
        `/api/studio/library/${id}/analytics?period=${period}&page=${page}`,
        { signal },
      ),
    initialData: period === "28d" && page === 1 ? initialData : undefined,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
}
