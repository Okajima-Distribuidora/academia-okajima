import {
  emptyContentFilters,
  type StudioContentFilters,
} from "@/lib/studio/content/filters";
import type { EngagementTimeFilter } from "@/lib/studio/stats/engagement-contracts";

export const queryKeys = {
  library: {
    analyticsForFile: (id: number) => ["library", "analytics", id] as const,
    analytics: (id: number, period: string, page: number) =>
      ["library", "analytics", id, period, page] as const,
    studioCatalog: (params: string) =>
      ["library", "studio-catalog", params] as const,
    all: ["library"] as const,
    catalog: (studio: boolean, search: string, page: number) =>
      ["library", "catalog", studio, search, page] as const,
    file: (id: number) => ["library", "file", id] as const,
    studioComments: (id: number, page: number) =>
      ["library", "comments", id, "studio", page] as const,
    comments: (id: number) => ["library", "comments", id] as const,
    access: (id: number, studio: boolean, version?: string) =>
      ["library", "access", id, studio, version] as const,
  },
  admin: {
    all: ["admin"] as const,
    users: {
      all: ["admin", "users"] as const,
      page: (page: number, pageSize: number, search: string) =>
        ["admin", "users", "page", page, pageSize, search] as const,
    },
  },
  studio: {
    engagement: (
      format: "all" | "videos" | "shorts",
      time: EngagementTimeFilter,
    ) => ["studio", "engagement", format, time] as const,
    analytics: (video: string | undefined, period: string, page: number) =>
      ["studio", "analytics", video ?? "all", period, page] as const,
    all: ["studio"] as const,
    titleSuggestions: (type: "videos" | "shorts", name: string) =>
      ["studio", "title-suggestions", type, name] as const,
    content: {
      all: ["studio", "content"] as const,
      page: (
        type: "videos" | "shorts",
        page: number,
        filters: StudioContentFilters = emptyContentFilters,
      ) => ["studio", "content", type, page, filters] as const,
    },
  },
} as const;
