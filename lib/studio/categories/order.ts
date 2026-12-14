import "server-only";

import type { Kysely } from "kysely";
import { recordVideoEvent } from "@/lib/audit/content";
import { getDb } from "@/lib/db";
import type { Database } from "@/lib/db/types";
import { privatizeUncategorizedVideos } from "@/lib/studio/content/category-privacy-server";
import {
  lockFeaturedSelection,
  reconcileFeaturedSelection,
} from "@/lib/studio/featured/replacements";
import {
  type StudioVideoLayout,
  type StudioVideoOrder,
  sameVideoOrder,
} from "./order-contract";

export class VideoOrderError extends Error {}
const validId = (id: number) =>
  Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
const validIds = (ids: number[]) =>
  Array.isArray(ids) &&
  ids.length <= 10000 &&
  ids.every(validId) &&
  new Set(ids).size === ids.length;

export async function reorderStudioSubcategoryVideos(
  categoryId: number,
  input: StudioVideoOrder,
  actorId: number,
  db: Kysely<Database> = getDb(),
) {
  if (
    !input ||
    !validIds(input.expectedIds) ||
    !input.expectedIds.length ||
    !validIds(input.videoIds) ||
    input.expectedIds.length !== input.videoIds.length ||
    input.videoIds.some((id) => !input.expectedIds.includes(id))
  ) {
    throw new VideoOrderError("Ordenação inválida.");
  }
  return saveStudioCategoryVideoLayout(
    categoryId,
    { type: input.type, subcategories: [input] },
    actorId,
    db,
  );
}

export async function saveStudioCategoryVideoLayout(
  categoryId: number,
  input: StudioVideoLayout,
  actorId: number,
  db: Kysely<Database> = getDb(),
) {
  if (
    !validId(categoryId) ||
    !validId(actorId) ||
    !input ||
    (input.type !== "videos" && input.type !== "shorts") ||
    !Array.isArray(input.subcategories) ||
    !input.subcategories.length ||
    input.subcategories.length > 500 ||
    input.subcategories.some(
      (group) =>
        !group ||
        !validId(group.subcategoryId) ||
        !validIds(group.expectedIds) ||
        !validIds(group.videoIds),
    ) ||
    new Set(input.subcategories.map((group) => group.subcategoryId)).size !==
      input.subcategories.length ||
    input.subcategories.reduce(
      (count, group) =>
        count + group.expectedIds.length + group.videoIds.length,
      0,
    ) > 20000
  ) {
    throw new VideoOrderError("Ordenação inválida.");
  }
  const groups = [...input.subcategories].sort(
    (a, b) => a.subcategoryId - b.subcategoryId,
  );
  // A move can merge duplicate links, but cannot remove a video entirely or copy it.
  const beforeCounts = new Map<number, number>();
  const afterCounts = new Map<number, number>();
  for (const group of groups) {
    for (const id of group.expectedIds)
      beforeCounts.set(id, (beforeCounts.get(id) ?? 0) + 1);
    for (const id of group.videoIds)
      afterCounts.set(id, (afterCounts.get(id) ?? 0) + 1);
  }
  if (
    [...beforeCounts].some(([id]) => !afterCounts.has(id)) ||
    [...afterCounts].some(([id, count]) => count > (beforeCounts.get(id) ?? 0))
  )
    throw new VideoOrderError("Movimentação inválida.");

  return db.transaction().execute(async (tx) => {
    await lockFeaturedSelection(tx);
    const groupIds = groups.map((group) => group.subcategoryId);
    const subcategories = await tx
      .selectFrom("academy_subcategories")
      .select("id")
      .where("category_id", "=", categoryId)
      .where("id", "in", groupIds)
      .orderBy("id")
      .forUpdate()
      .execute();
    if (subcategories.length !== groups.length)
      throw new VideoOrderError("Subcategoria não encontrada nesta categoria.");
    // Avoid joined video locks: the existing move command locks videos first.
    const links = await tx
      .selectFrom("academy_video_subcategories")
      .select(["video_id", "subcategory_id", "sort_order"])
      .where("subcategory_id", "in", groupIds)
      .orderBy("subcategory_id")
      .orderBy("video_id")
      .forUpdate()
      .execute();
    const allIds = [...new Set(links.map((link) => link.video_id))];
    const videos = allIds.length
      ? await tx
          .selectFrom("videos")
          .select(["id", "time"])
          .where("id", "in", allIds)
          .where("is_short", "=", input.type === "shorts" ? 1 : 0)
          .where("deleted_at", "is", null)
          .where("upload_status", "not in", ["deleted", "cancelled"])
          .execute()
      : [];
    const available = new Map(videos.map((video) => [video.id, video]));
    const current = new Map(
      groups.map((group) => [
        group.subcategoryId,
        links
          .filter(
            (link) =>
              link.subcategory_id === group.subcategoryId &&
              available.has(link.video_id),
          )
          .sort(
            (a, b) =>
              a.sort_order - b.sort_order ||
              available.get(b.video_id)!.time -
                available.get(a.video_id)!.time ||
              b.video_id - a.video_id,
          )
          .map((link) => link.video_id),
      ]),
    );
    if (
      groups.every((group) =>
        sameVideoOrder(current.get(group.subcategoryId)!, group.videoIds),
      )
    )
      return { changed: false };
    if (
      groups.some(
        (group) =>
          !sameVideoOrder(current.get(group.subcategoryId)!, group.expectedIds),
      )
    )
      throw new VideoOrderError(
        "Os vídeos desta subcategoria mudaram ou a ordem foi alterada por outra pessoa. Cancele a edição e atualize a página antes de tentar novamente.",
      );

    const removedByVideo = new Map<number, number[]>();
    for (const group of groups) {
      const before = new Set(group.expectedIds),
        after = new Set(group.videoIds);
      for (const id of before)
        if (!after.has(id)) {
          await tx
            .deleteFrom("academy_video_subcategories")
            .where("subcategory_id", "=", group.subcategoryId)
            .where("video_id", "=", id)
            .execute();
          removedByVideo.set(id, [
            ...(removedByVideo.get(id) ?? []),
            group.subcategoryId,
          ]);
        }
      for (const id of after)
        if (!before.has(id)) {
          await tx
            .insertInto("academy_video_subcategories")
            .values({
              subcategory_id: group.subcategoryId,
              video_id: id,
              created_at: new Date(),
            })
            .execute();
        }
      const positions = new Map(
        group.expectedIds.map((id, position) => [id, position]),
      );
      for (const [position, id] of group.videoIds.entries()) {
        await tx
          .updateTable("academy_video_subcategories")
          .set({ sort_order: position })
          .where("subcategory_id", "=", group.subcategoryId)
          .where("video_id", "=", id)
          .execute();
        const previous = positions.get(id);
        if (previous !== undefined && previous !== position)
          await recordVideoEvent(tx, id, actorId, "categories:reorder", {
            subcategoryId: group.subcategoryId,
            before: previous + 1,
            after: position + 1,
          });
      }
    }
    for (const [id, sourceIds] of removedByVideo)
      await recordVideoEvent(tx, id, actorId, "categories:move", {
        sourceIds,
        destinationIds: groups
          .filter((group) => group.videoIds.includes(id))
          .map((group) => group.subcategoryId),
      });
    for (const group of groups) {
      if (!group.expectedIds.some((id) => !group.videoIds.includes(id)))
        continue;
      const remaining = await tx
        .selectFrom("academy_video_subcategories")
        .select("video_id")
        .where("subcategory_id", "=", group.subcategoryId)
        .executeTakeFirst();
      if (!remaining)
        await tx
          .updateTable("academy_subcategories")
          .set({ is_active: 0, updated_at: new Date() })
          .where("id", "=", group.subcategoryId)
          .where("is_active", "=", 1)
          .execute();
    }
    if (await privatizeUncategorizedVideos(tx, allIds, actorId)) {
      await reconcileFeaturedSelection(tx);
    }
    return { changed: true };
  });
}
