import "server-only";
import { getDb } from "@/lib/db";
import { decodeLegacyText, normalizeVimeoWatchId } from "./catalog";
import type { ShortVideo } from "./shorts-contracts";

/** Input is already ordered newest first. Keep that item and shuffle the rest. */
export function shuffleShortsAfterNewest(
  videos: readonly ShortVideo[],
  random: () => number = Math.random,
): ShortVideo[] {
  const shuffled = [...videos];
  for (let i = shuffled.length - 1; i > 1; i--) {
    const j = 1 + Math.floor(random() * i);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function publicShortsQuery() {
  return getDb()
    .selectFrom("videos")
    .where("is_short", "=", 1)
    .where("privacy", "=", 0)
    .where("approved", "=", 1)
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0)
    .where("upload_status", "=", "ready")
    .where("deleted_at", "is", null);
}

export async function listShorts(): Promise<ShortVideo[]> {
  const rows = await publicShortsQuery()
    .select(["id", "title", "vimeo", "views"])
    .orderBy("time", "desc")
    .orderBy("id", "desc")
    .execute();
  const videos = rows.flatMap((row) => {
    const vimeoId = normalizeVimeoWatchId(row.vimeo);
    return vimeoId
      ? [
          {
            id: row.id,
            title: decodeLegacyText(row.title),
            vimeoId,
            views: row.views,
          },
        ]
      : [];
  });
  return shuffleShortsAfterNewest(videos);
}
