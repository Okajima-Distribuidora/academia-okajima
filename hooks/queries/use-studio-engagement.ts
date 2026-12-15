"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";
import type {
  EngagementFormat,
  EngagementReport,
  EngagementTimeFilter,
} from "@/lib/studio/stats/engagement-contracts";

export function useStudioEngagement(
  format: EngagementFormat,
  time: EngagementTimeFilter,
) {
  return useQuery({
    queryKey: queryKeys.studio.engagement(format, time),
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ format, period: time.period });
      if (time.period === "custom") {
        params.set("start", time.start);
        params.set("end", time.end);
      }
      return apiRequest<EngagementReport>(`/api/studio/engagement?${params}`, {
        signal,
      });
    },
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
}
