import { watchDay } from "@/lib/home/watch-time-rules";
import {
  ANALYTICS_PAGE_SIZE,
  type AnalyticsPeriod,
  analyticsWindow,
} from "@/lib/studio/stats/analytics-contracts";
import type { LibraryAnalyticsReport } from "./analytics-contracts";
import { type PageTimes, readingProgress } from "./engagement-rules";

type Event = { user_id: number; created_at: Date };
export type ReadingSession = Event & {
  version_id: string;
  version: { number: number };
  updated_at: Date;
  page_count: number;
  page_ms: unknown;
};

// Reading is a cohort of sessions opened in the period, not a timestamped
// history of checkpoints. Never combine pages from different PDF versions.
export function buildLibraryAnalytics(
  period: AnalyticsPeriod,
  requestedPage: number,
  sessions: ReadingSession[],
  downloads: Event[],
  comments: Event[],
  now = Date.now(),
): LibraryAnalyticsReport {
  const { start, end } = analyticsWindow(period, now);
  const included = (event: Event) =>
    event.created_at.getTime() >= start && event.created_at.getTime() < end;
  const key = (ms: number) =>
    period === "24h"
      ? new Date(Math.floor(ms / 3_600_000) * 3_600_000).toISOString()
      : watchDay(ms);
  const history = new Map<string, LibraryAnalyticsReport["history"][number]>();
  for (let hour = start; hour < end; hour += 3_600_000) {
    const date = key(hour);
    history.set(date, { date, views: 0, downloads: 0, comments: 0 });
  }
  const people = new Map<number, LibraryAnalyticsReport["rows"][number]>();
  const versions = new Map<
    string,
    {
      userId: number;
      number: number;
      pages: number;
      times: PageTimes;
      latest: number;
    }
  >();
  const person = (event: Event, at = event.created_at) => {
    let row = people.get(event.user_id);
    if (!row) {
      row = {
        userId: event.user_id,
        userName: `Usuário #${event.user_id}`,
        views: 0,
        downloads: 0,
        comments: 0,
        activeMs: 0,
        lastActivityAt: at.toISOString(),
        reading: null,
      };
      people.set(event.user_id, row);
    }
    if (at.getTime() > Date.parse(row.lastActivityAt))
      row.lastActivityAt = at.toISOString();
    return row;
  };
  for (const session of sessions.filter(included)) {
    const row = person(session, session.updated_at);
    row.views++;
    history.get(key(session.created_at.getTime()))!.views++;
    const identity = `${session.user_id}:${session.version_id}`;
    const version = versions.get(identity) ?? {
      userId: session.user_id,
      number: session.version.number,
      pages: session.page_count,
      times: {},
      latest: 0,
    };
    version.latest = Math.max(version.latest, session.updated_at.getTime());
    if (
      session.page_ms &&
      typeof session.page_ms === "object" &&
      !Array.isArray(session.page_ms)
    ) {
      for (const [page, ms] of Object.entries(session.page_ms)) {
        if (
          !/^[1-9]\d*$/.test(page) ||
          Number(page) > version.pages ||
          typeof ms !== "number" ||
          !Number.isSafeInteger(ms) ||
          ms < 0
        )
          continue;
        version.times[page] = (version.times[page] ?? 0) + ms;
        row.activeMs += ms;
      }
    }
    versions.set(identity, version);
  }
  for (const [metric, events] of [
    ["downloads", downloads],
    ["comments", comments],
  ] as const) {
    for (const event of events.filter(included)) {
      person(event)[metric]++;
      history.get(key(event.created_at.getTime()))![metric]++;
    }
  }
  const readers = new Set<number>();
  const completed = new Set<number>();
  const latest = new Map<number, number>();
  for (const version of versions.values()) {
    const progress = readingProgress(version.times, version.pages);
    if (progress.started) readers.add(version.userId);
    if (progress.completed) completed.add(version.userId);
    if (version.latest >= (latest.get(version.userId) ?? 0)) {
      people.get(version.userId)!.reading = {
        version: version.number,
        pages: version.pages,
        consulted: progress.consulted,
        started: progress.started,
        completed: progress.completed,
      };
      latest.set(version.userId, version.latest);
    }
  }
  const rows = [...people.values()].sort(
    (a, b) =>
      Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt) ||
      a.userId - b.userId,
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / ANALYTICS_PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const points = [...history.values()];
  return {
    period,
    from: new Date(start).toISOString(),
    to: new Date(end).toISOString(),
    summary: {
      views: points.reduce((sum, p) => sum + p.views, 0),
      downloads: points.reduce((sum, p) => sum + p.downloads, 0),
      comments: points.reduce((sum, p) => sum + p.comments, 0),
      viewers: rows.filter((row) => row.views > 0).length,
      readers: readers.size,
      completed: completed.size,
    },
    history: points,
    total: rows.length,
    page,
    totalPages,
    rows: rows.slice(
      (page - 1) * ANALYTICS_PAGE_SIZE,
      page * ANALYTICS_PAGE_SIZE,
    ),
  };
}
