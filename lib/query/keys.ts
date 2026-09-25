import {
  emptyContentFilters,
  type StudioContentFilters,
} from "@/lib/studio/content/filters";

export const queryKeys = {
  admin: {
    all: ["admin"] as const,
    users: {
      all: ["admin", "users"] as const,
      page: (page: number, pageSize: number, search: string) =>
        ["admin", "users", "page", page, pageSize, search] as const,
    },
  },
  studio: {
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
