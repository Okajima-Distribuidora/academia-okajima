import type { ExpressionBuilder } from "kysely";
import type { Database } from "@/lib/db/types";

export function hasActiveFeaturedCategory(
  eb: ExpressionBuilder<Database, "videos">,
) {
  return eb.exists(
    eb
      .selectFrom("academy_video_subcategories")
      .innerJoin(
        "academy_subcategories",
        "academy_subcategories.id",
        "academy_video_subcategories.subcategory_id",
      )
      .innerJoin(
        "academy_categories",
        "academy_categories.id",
        "academy_subcategories.category_id",
      )
      .select("academy_video_subcategories.video_id")
      .whereRef("academy_video_subcategories.video_id", "=", "videos.id")
      .where("academy_subcategories.is_active", "=", 1)
      .where("academy_categories.is_active", "=", 1),
  );
}
