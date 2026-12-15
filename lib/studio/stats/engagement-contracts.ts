export type EngagementFormat = "all" | "videos" | "shorts";

export const engagementPeriods = [
  { value: "all", label: "Todo o período" },
  { value: "24h", label: "Últimas 24 horas" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "28d", label: "Últimos 28 dias" },
  { value: "90d", label: "Últimos 90 dias" },
  { value: "custom", label: "Personalizado" },
] as const;
export type EngagementPeriod = (typeof engagementPeriods)[number]["value"];
export type EngagementTimeFilter =
  | { period: Exclude<EngagementPeriod, "custom"> }
  | { period: "custom"; start: string; end: string };

export function engagementToday(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function engagementWindow(
  filter: EngagementTimeFilter,
  now = Date.now(),
): { start: number; end: number } | null {
  if (filter.period === "all") return null;
  if (filter.period !== "custom") {
    const hours = { "24h": 24, "7d": 168, "28d": 672, "90d": 2160 }[
      filter.period
    ];
    if (!hours) throw new Error("Período inválido.");
    return { start: now - hours * 3_600_000, end: now };
  }
  const validDate = (date: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  if (
    !validDate(filter.start) ||
    !validDate(filter.end) ||
    filter.start < "2020-01-01" ||
    filter.start > filter.end ||
    filter.end > engagementToday(now)
  ) {
    throw new Error(
      "Selecione um intervalo válido, de 2020 até hoje, com a data inicial anterior ou igual à final.",
    );
  }
  // Inclusive calendar dates in São Paulo; since 2020 the offset is UTC−03.
  return {
    start: Date.parse(`${filter.start}T00:00:00-03:00`),
    end: Math.min(Date.parse(`${filter.end}T00:00:00-03:00`) + 86_400_000, now),
  };
}

export function isEngagementFormat(value: string): value is EngagementFormat {
  return value === "all" || value === "videos" || value === "shorts";
}

export function approvalRate(likes: number, dislikes: number): number | null {
  return likes + dislikes > 0 ? (likes / (likes + dislikes)) * 100 : null;
}

export interface EngagementReport {
  summary: {
    likes: number;
    dislikes: number;
    comments: number;
    replies: number;
    people: number;
  };
  topVideos: Array<{
    id: number;
    publicId: string;
    title: string;
    thumbnailUrl: string | null;
    likes: number;
    comments: number;
    replies: number;
    interactions: number;
  }>;
  conversations: Array<{
    id: number;
    kind: "comment" | "reply";
    publicId: string;
    videoTitle: string;
    author: string;
    text: string;
    createdAt: string;
  }>;
}
