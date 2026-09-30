"use client";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";
import type {
  AnalyticsPeriod,
  AnalyticsReport,
} from "@/lib/studio/stats/analytics-contracts";

export function useStudioAnalytics(
  period: AnalyticsPeriod,
  page: number,
  video?: string,
) {
  return useQuery({
    queryKey: queryKeys.studio.analytics(video, period, page),
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ period, page: String(page) });
      if (video) params.set("video", video);
      return apiRequest<AnalyticsReport>(`/api/studio/analytics?${params}`, {
        signal,
      });
    },
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
}
