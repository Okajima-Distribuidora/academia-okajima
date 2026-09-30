export type AnalyticsPeriod = "24h" | "7d" | "28d";

export function formatWatchHours(hours: number) {
  const seconds = Math.max(
    0,
    Number.isFinite(hours) ? Math.round(hours * 3600) : 0,
  );
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600)
    return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
  return `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`;
}
export const ANALYTICS_PAGE_SIZE = 20;
export const analyticsPeriods = [
  { value: "24h", label: "Últimas 24 horas" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "28d", label: "Últimos 28 dias" },
] as const;

export function analyticsWindow(period: AnalyticsPeriod, now = Date.now()) {
  const hour = 3_600_000;
  const end = now;
  const hours = period === "24h" ? 24 : period === "7d" ? 168 : 672;
  // Include the current partial hour without splitting the first stored bucket.
  return { start: Math.ceil(end / hour) * hour - hours * hour, end };
}

export interface AnalyticsReport {
  period: AnalyticsPeriod;
  from: string;
  to: string;
  summary: {
    views: number;
    watchHours: number;
    totalVideos: number;
    viewHistory: Array<{ date: string; views: number }>;
    watchHistory: Array<{ date: string; watchHours: number }>;
    publishedVideoHistory: Array<{
      date: string;
      rangeLabel: string;
      videos: number;
    }>;
  };
  viewers: number;
  total: number;
  page: number;
  totalPages: number;
  rows: Array<{
    userId: number;
    userName: string;
    videoId: string;
    videoTitle: string;
    watchedSeconds: number | null;
    positionSeconds: number | null;
    completed: boolean | null;
    lastWatchedAt: string | null;
  }>;
}
