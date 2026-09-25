import { type SelectQueryBuilder, sql } from "kysely";
import type { Database } from "@/lib/db/types";
import { escapeLikeText, type StudioContentFilters } from "./filters";

export function filterStudioContent<O>(
  query: SelectQueryBuilder<Database, "videos", O>,
  filters: StudioContentFilters,
) {
  let filtered = query;
  if (filters.name)
    filtered = filtered.where(
      sql<boolean>`videos.title like ${`%${escapeLikeText(filters.name)}%`} escape '!'`,
    );
  if (filters.privacy.length)
    filtered = filtered.where("videos.privacy", "in", filters.privacy);
  if (filters.statuses.length)
    filtered = filtered.where("videos.upload_status", "in", filters.statuses);
  if (filters.categoryIds.length || filters.subcategoryIds.length) {
    filtered = filtered.where((eb) =>
      eb.exists(
        eb
          .selectFrom("academy_video_subcategories as links")
          .innerJoin(
            "academy_subcategories as subcategory",
            "subcategory.id",
            "links.subcategory_id",
          )
          .select("links.video_id")
          .whereRef("links.video_id", "=", "videos.id")
          .where((category) =>
            category.or([
              ...(filters.categoryIds.length
                ? [
                    category(
                      "subcategory.category_id",
                      "in",
                      filters.categoryIds,
                    ),
                  ]
                : []),
              ...(filters.subcategoryIds.length
                ? [
                    category(
                      "links.subcategory_id",
                      "in",
                      filters.subcategoryIds,
                    ),
                  ]
                : []),
            ]),
          ),
      ),
    );
  }
  // The legacy upload date is a Unix timestamp. Calendar bounds use Brasilia time.
  if (filters.from)
    filtered = filtered.where(
      "videos.time",
      ">=",
      Date.parse(`${filters.from}T00:00:00-03:00`) / 1000,
    );
  if (filters.to)
    filtered = filtered.where(
      "videos.time",
      "<",
      Date.parse(`${filters.to}T00:00:00-03:00`) / 1000 + 86400,
    );
  return filtered;
}
