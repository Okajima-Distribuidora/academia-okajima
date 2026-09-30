import "server-only";
import type { Kysely } from "kysely";
import { auditVideoChange, videoSnapshot } from "@/lib/audit/content";
import { getDb } from "@/lib/db";
import type { Database } from "@/lib/db/types";

export async function updateStudioVideoCategories(
  publicId: string,
  ids: number[],
  db: Kysely<Database> = getDb(),
  actorId: number | null = null,
) {
  if (
    !Array.isArray(ids) ||
    ids.length > 1000 ||
    ids.some((id) => !Number.isSafeInteger(id) || id < 1)
  )
    throw new Error("Seleção de categorias inválida.");
  const selected = [...new Set(ids)];
  await db.transaction().execute(async (trx) => {
    const video = await trx
      .selectFrom("videos")
      .select("id")
      .where("video_id", "=", publicId)
      .where("deleted_at", "is", null)
      .where("upload_status", "!=", "deleted")
      .forUpdate()
      .executeTakeFirst();
    if (!video) throw new Error("Vídeo não encontrado.");
    const before = await videoSnapshot(trx, video.id);
    const available = await trx
      .selectFrom("academy_subcategories")
      .innerJoin(
        "academy_categories",
        "academy_categories.id",
        "academy_subcategories.category_id",
      )
      .select("academy_subcategories.id")
      .where("academy_subcategories.is_active", "=", 1)
      .where("academy_categories.is_active", "=", 1)
      .execute();
    const allowed = new Set(available.map((item) => item.id));
    if (selected.some((id) => !allowed.has(id)))
      throw new Error(
        "Uma categoria foi desativada. Atualize a página e tente novamente.",
      );
    const existing = await trx
      .selectFrom("academy_video_subcategories")
      .select("subcategory_id")
      .where("video_id", "=", video.id)
      .execute();
    // Preserve hidden inactive links and the creation timestamps of unchanged links.
    const removed = existing
      .filter(
        (item) =>
          allowed.has(item.subcategory_id) &&
          !selected.includes(item.subcategory_id),
      )
      .map((item) => item.subcategory_id);
    const added = selected.filter(
      (id) => !existing.some((item) => item.subcategory_id === id),
    );
    if (removed.length)
      await trx
        .deleteFrom("academy_video_subcategories")
        .where("video_id", "=", video.id)
        .where("subcategory_id", "in", removed)
        .execute();
    if (added.length)
      await trx
        .insertInto("academy_video_subcategories")
        .values(
          added.map((id) => ({
            video_id: video.id,
            subcategory_id: id,
            created_at: new Date(),
          })),
        )
        .execute();
    await auditVideoChange(trx, video.id, actorId, "categories", before);
  });
}
