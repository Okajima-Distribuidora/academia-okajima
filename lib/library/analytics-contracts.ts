import type { AnalyticsPeriod } from "@/lib/studio/stats/analytics-contracts";

export type LibraryAnalyticsMetric = "views" | "downloads" | "comments";
export interface LibraryAnalyticsReport {
  period: AnalyticsPeriod;
  from: string;
  to: string;
  summary: Record<LibraryAnalyticsMetric, number> & {
    viewers: number;
    readers: number;
    completed: number;
  };
  history: Array<Record<LibraryAnalyticsMetric, number> & { date: string }>;
  total: number;
  page: number;
  totalPages: number;
  rows: Array<{
    userId: number;
    userName: string;
    views: number;
    downloads: number;
    comments: number;
    activeMs: number;
    lastActivityAt: string;
    reading: null | {
      version: number;
      consulted: number;
      pages: number;
      started: boolean;
      completed: boolean;
    };
  }>;
}
