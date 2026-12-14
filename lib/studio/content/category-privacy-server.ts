import "server-only";
import type { Transaction } from "kysely";
import { recordVideoEvent } from "@/lib/audit/content";
import type { Database } from "@/lib/db/types";
import { hasActiveFeaturedCategory } from "@/lib/studio/featured/category-eligibility";

// Call while holding the shared catalog write lock, in the same transaction
// that changes category membership/status. Never automatically republishes.
export async function privatizeUncategorizedVideos(
  tx: Transaction<Database>,
  videoIds?: number[],
  actorId: number | null = null,
) {
  if (videoIds?.length === 0) return 0;
  let query = tx
    .selectFrom("videos")
    .select(["id", "privacy"])
    .where("is_short", "=", 0)
    .where("privacy", "!=", 1)
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0)
    .where("deleted_at", "is", null)
    .where("upload_status", "not in", ["deleted", "cancelled"])
    .where((eb) => eb.not(hasActiveFeaturedCategory(eb)))
    .orderBy("id", "asc")
    .forUpdate();
  if (videoIds) query = query.where("id", "in", videoIds);
  const videos = await query.execute();
  for (const video of videos) {
    await tx
      .updateTable("videos")
      .set({ privacy: 1 })
      .where("id", "=", video.id)
      .execute();
    await recordVideoEvent(
      tx,
      video.id,
      actorId,
      "visibility:auto-private-no-category",
      {
        changes: { privacy: { before: video.privacy, after: 1 } },
        reason: "missing-active-category",
      },
    );
  }
  return videos.length;
}
