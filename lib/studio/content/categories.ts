import "server-only";
import type { Kysely } from "kysely";
import { auditVideoChange, videoSnapshot } from "@/lib/audit/content";
import { getDb } from "@/lib/db";
import type { Database } from "@/lib/db/types";
import type { StudioVideoSubcategoryMove } from "@/lib/studio/categories/move-contract";
import {
  lockFeaturedSelection,
  reconcileFeaturedSelection,
} from "@/lib/studio/featured/replacements";
import { privatizeUncategorizedVideos } from "./category-privacy-server";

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
    await lockFeaturedSelection(trx);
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
      .execute();
    const allowed = new Set(available.map((item) => item.id));
    if (selected.some((id) => !allowed.has(id)))
      throw new Error(
        "Uma subcategoria não está mais disponível. Atualize a página e tente novamente.",
      );
    const existing = await trx
      .selectFrom("academy_video_subcategories")
      .select("subcategory_id")
      .where("video_id", "=", video.id)
      .execute();
    // Preserve creation timestamps of unchanged links.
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
    if (await privatizeUncategorizedVideos(trx, [video.id], actorId)) {
      await reconcileFeaturedSelection(trx);
    }
    await auditVideoChange(trx, video.id, actorId, "categories", before);
  });
}

export async function moveStudioVideoSubcategory(
  categoryId: number,
  move: StudioVideoSubcategoryMove,
  actorId: number,
  db: Kysely<Database> = getDb(),
): Promise<{ changed: boolean }> {
  const validId = (id: number) =>
    Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
  if (
    !validId(categoryId) ||
    !validId(actorId) ||
    !move ||
    typeof move.publicId !== "string" ||
    !move.publicId.trim() ||
    !validId(move.sourceId) ||
    !validId(move.destinationId) ||
    move.sourceId === move.destinationId ||
    (move.type !== "videos" && move.type !== "shorts")
  ) {
    throw new Error("Movimentação inválida.");
  }

  return db.transaction().execute(async (trx) => {
    await lockFeaturedSelection(trx);
    const video = await trx
      .selectFrom("videos")
      .select(["id", "is_short"])
      .where("video_id", "=", move.publicId)
      .where("deleted_at", "is", null)
      .where("upload_status", "!=", "deleted")
      .where("upload_status", "!=", "cancelled")
      .forUpdate()
      .executeTakeFirst();
    if (!video || (video.is_short === 1) !== (move.type === "shorts")) {
      throw new Error("Vídeo não encontrado nesta aba. Atualize a página.");
    }

    const subcategories = await trx
      .selectFrom("academy_subcategories")
      .select("id")
      .where("category_id", "=", categoryId)
      .where("id", "in", [move.sourceId, move.destinationId])
      .orderBy("id", "asc")
      .forUpdate()
      .execute();
    if (subcategories.length !== 2) {
      throw new Error("As subcategorias precisam pertencer à categoria atual.");
    }

    const links = await trx
      .selectFrom("academy_video_subcategories")
      .select("subcategory_id")
      .where("video_id", "=", video.id)
      .where("subcategory_id", "in", [move.sourceId, move.destinationId])
      .execute();
    const hasSource = links.some(
      (link) => link.subcategory_id === move.sourceId,
    );
    const hasDestination = links.some(
      (link) => link.subcategory_id === move.destinationId,
    );
    if (!hasSource) {
      if (hasDestination) return { changed: false };
      throw new Error(
        "O vídeo não está mais na subcategoria de origem. Atualize a página.",
      );
    }

    const before = await videoSnapshot(trx, video.id);
    if (!hasDestination) {
      await trx
        .insertInto("academy_video_subcategories")
        .values({
          video_id: video.id,
          subcategory_id: move.destinationId,
          created_at: new Date(),
        })
        .execute();
    }
    await trx
      .deleteFrom("academy_video_subcategories")
      .where("video_id", "=", video.id)
      .where("subcategory_id", "=", move.sourceId)
      .execute();
    const remainingVideo = await trx
      .selectFrom("academy_video_subcategories")
      .select("video_id")
      .where("subcategory_id", "=", move.sourceId)
      .executeTakeFirst();
    if (!remainingVideo) {
      await trx
        .updateTable("academy_subcategories")
        .set({ is_active: 0, updated_at: new Date() })
        .where("id", "=", move.sourceId)
        .where("is_active", "=", 1)
        .execute();
    }
    if (await privatizeUncategorizedVideos(trx, [video.id], actorId)) {
      await reconcileFeaturedSelection(trx);
    }
    await auditVideoChange(trx, video.id, actorId, "categories:move", before);
    return { changed: true };
  });
}
