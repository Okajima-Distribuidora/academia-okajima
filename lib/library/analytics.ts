import "server-only";
import { getPrisma } from "@/lib/db/prisma";
import { decodeLegacyText } from "@/lib/home/catalog";
import {
  type AnalyticsPeriod,
  analyticsWindow,
} from "@/lib/studio/stats/analytics-contracts";
import { buildLibraryAnalytics } from "./analytics-rules";

export async function getLibraryAnalytics(
  id: number,
  period: AnalyticsPeriod,
  page: number,
) {
  const now = Date.now();
  const { start, end } = analyticsWindow(period, now);
  const where = {
    post_id: id,
    created_at: { gte: new Date(start), lt: new Date(end) },
  };
  return getPrisma().$transaction(
    async (tx) => {
      if (
        !(await tx.pt_posts.findFirst({
          where: { id, library_deleted_at: null },
          select: { id: true },
        }))
      )
        return null;
      const sessions = await tx.academy_library_read_sessions.findMany({
        where,
        select: {
          user_id: true,
          version_id: true,
          version: { select: { number: true } },
          created_at: true,
          updated_at: true,
          page_count: true,
          page_ms: true,
        },
      });
      const downloads = await tx.academy_library_downloads.findMany({
        where,
        select: { user_id: true, created_at: true },
      });
      const comments = await tx.academy_library_comments.findMany({
        where: { ...where, hidden: false },
        select: { user_id: true, created_at: true },
      });
      const report = buildLibraryAnalytics(
        period,
        page,
        sessions,
        downloads,
        comments,
        now,
      );
      const users = await tx.users.findMany({
        where: { id: { in: report.rows.map((row) => row.userId) } },
        select: { id: true, username: true, first_name: true, last_name: true },
      });
      const names = new Map(
        users.map((user) => [
          user.id,
          decodeLegacyText(
            [user.first_name, user.last_name].filter(Boolean).join(" ") ||
              user.username,
          ),
        ]),
      );
      report.rows = report.rows.map((row) => ({
        ...row,
        userName: names.get(row.userId) || row.userName,
      }));
      return report;
    },
    { isolationLevel: "RepeatableRead" },
  );
}
