import "server-only";
import { sql } from "kysely";
import { getDb } from "@/lib/db";
import { decodeLegacyText } from "@/lib/home/catalog";
import { watchDay } from "@/lib/home/watch-time-rules";
import {
  ANALYTICS_PAGE_SIZE,
  type AnalyticsPeriod,
  type AnalyticsReport,
  analyticsWindow,
} from "./analytics-contracts";

export async function getStudioAnalytics(
  period: AnalyticsPeriod,
  requestedPage: number,
  publicId?: string,
): Promise<AnalyticsReport | null> {
  const db = getDb();
  const { start, end } = analyticsWindow(period);
  let scope = db
    .selectFrom("videos")
    .select("id")
    .where("deleted_at", "is", null)
    .where("upload_status", "=", "ready")
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0);
  if (publicId) {
    scope = scope.where("video_id", "=", publicId);
    if (!(await scope.executeTakeFirst())) return null;
  } else {
    scope = scope
      .where("privacy", "=", 0)
      .where("approved", "=", 1)
      .where("is_short", "=", 0);
  }
  const views = db
    .selectFrom("views")
    .where("video_id", "in", scope)
    .where("time", ">=", start / 1000)
    .where("time", "<", end / 1000);
  const watch = db
    .selectFrom("academy_video_watch_hourly")
    .where("video_id", "in", scope)
    .where("hour_start_ms", ">=", start)
    .where("hour_start_ms", "<", end);
  const viewPoints = await views
    .select([
      sql<number>`floor(time / 3600) * 3600000`.as("hour"),
      sql<string>`count(*)`.as("count"),
    ])
    .groupBy("hour")
    .execute();
  const watchPoints = await watch
    .select(["hour_start_ms", sql<string>`sum(watched_ms)`.as("ms")])
    .groupBy("hour_start_ms")
    .execute();
  // Publication records the upload becoming ready, regardless of current visibility or format.
  const published = await db
    .selectFrom("videos")
    .select("ready_at")
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0)
    .where("upload_status", "=", "ready")
    .where("deleted_at", "is", null)
    .$if(Boolean(publicId), (query) => query.where("video_id", "=", publicId!))
    .where("ready_at", ">=", new Date(start))
    .where("ready_at", "<", new Date(end))
    .execute();
  const key = (ms: number) =>
    period === "24h" ? new Date(ms).toISOString() : watchDay(ms);
  const points = new Map<
    string,
    { date: string; views: number; watchHours: number; videos: number }
  >();
  for (let hour = start; hour < end; hour += 3_600_000) {
    const date = key(hour);
    if (!points.has(date))
      points.set(date, { date, views: 0, watchHours: 0, videos: 0 });
  }
  for (const row of viewPoints) {
    const point = points.get(key(Number(row.hour)));
    if (point) point.views += Number(row.count);
  }
  for (const row of watchPoints) {
    const point = points.get(key(Number(row.hour_start_ms)));
    if (point) point.watchHours += Number(row.ms) / 3_600_000;
  }
  for (const row of published) {
    if (row.ready_at) {
      const point = points.get(
        key(Math.floor(row.ready_at.getTime() / 3_600_000) * 3_600_000),
      );
      if (point) point.videos++;
    }
  }

  // UNION deduplicates a viewer/video pair across the three sources.
  const audience = views
    .select(["user_id", "video_id"])
    .where("user_id", ">", 0)
    .union(
      watch
        .select(["user_id", "video_id"])
        .where("watched_ms", ">", 0)
        .where("user_id", ">", 0),
    )
    .union(
      db
        .selectFrom("academy_video_progress")
        .select(["user_id", "video_id"])
        .where("user_id", ">", 0)
        .where("video_id", "in", scope)
        .where("last_watched_at", ">=", new Date(start))
        .where("last_watched_at", "<", new Date(end)),
    );
  const totals = await db
    .selectFrom(audience.as("audience"))
    .select([
      sql<string>`count(*)`.as("total"),
      sql<string>`count(distinct user_id)`.as("viewers"),
    ])
    .executeTakeFirstOrThrow();
  const total = Number(totals.total);
  const totalPages = Math.max(1, Math.ceil(total / ANALYTICS_PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const watched = watch
    .select(["user_id", "video_id", sql<string>`sum(watched_ms)`.as("ms")])
    .groupBy(["user_id", "video_id"]);
  const rows = await db
    .selectFrom(audience.as("audience"))
    .innerJoin("videos", "videos.id", "audience.video_id")
    .leftJoin("users", "users.id", "audience.user_id")
    .leftJoin(
      views
        .select(["user_id", "video_id", sql<number>`max(time)`.as("lastView")])
        .groupBy(["user_id", "video_id"])
        .as("activity"),
      (join) =>
        join
          .onRef("activity.video_id", "=", "audience.video_id")
          .onRef("activity.user_id", "=", "audience.user_id"),
    )
    .leftJoin("academy_video_progress as progress", (join) =>
      join
        .onRef("progress.video_id", "=", "audience.video_id")
        .onRef("progress.user_id", "=", "audience.user_id"),
    )
    .leftJoin(watched.as("watched"), (join) =>
      join
        .onRef("watched.video_id", "=", "audience.video_id")
        .onRef("watched.user_id", "=", "audience.user_id"),
    )
    .select([
      "audience.user_id",
      "users.first_name",
      "users.last_name",
      "users.username",
      "videos.video_id",
      "videos.title",
      "watched.ms",
      "activity.lastView",
      "progress.resume_position_seconds",
      "progress.completed_at",
      "progress.last_watched_at",
      "progress.id as progressId",
    ])
    .orderBy("progress.last_watched_at", "desc")
    .orderBy("audience.user_id", "asc")
    .orderBy("audience.video_id", "asc")
    .limit(ANALYTICS_PAGE_SIZE)
    .offset((page - 1) * ANALYTICS_PAGE_SIZE)
    .execute();
  const history = [...points.values()];
  return {
    period,
    from: new Date(start).toISOString(),
    to: new Date(end).toISOString(),
    summary: {
      views: history.reduce((sum, point) => sum + point.views, 0),
      watchHours: history.reduce((sum, point) => sum + point.watchHours, 0),
      totalVideos: published.length,
      viewHistory: history.map(({ date, views }) => ({ date, views })),
      watchHistory: history.map(({ date, watchHours }) => ({
        date,
        watchHours,
      })),
      publishedVideoHistory: history.map(({ date, videos }) => ({
        date,
        rangeLabel: date,
        videos,
      })),
    },
    viewers: Number(totals.viewers),
    total,
    page,
    totalPages,
    rows: rows.map((row) => ({
      userId: row.user_id,
      userName: decodeLegacyText(
        [row.first_name, row.last_name].filter(Boolean).join(" ").trim() ||
          row.username ||
          "Usuário removido",
      ),
      videoId: row.video_id,
      videoTitle: decodeLegacyText(row.title),
      watchedSeconds: row.ms === null ? null : Number(row.ms) / 1000,
      positionSeconds: row.resume_position_seconds,
      completed: row.progressId === null ? null : row.completed_at !== null,
      lastWatchedAt:
        row.last_watched_at || row.lastView
          ? new Date(
              Math.max(
                row.last_watched_at?.getTime() ?? 0,
                Number(row.lastView ?? 0) * 1000,
              ),
            ).toISOString()
          : null,
    })),
  };
}
