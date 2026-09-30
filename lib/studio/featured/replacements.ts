import "server-only";
import { sql, type Transaction } from "kysely";
import { changes, recordVideoEvent } from "@/lib/audit/content";
import { getDb } from "@/lib/db";
import type { Database } from "@/lib/db/types";
import { hasActiveFeaturedCategory } from "./category-eligibility";
import { reconcileFeaturedState } from "./replacement-rules";

export async function lockFeaturedSelection(trx: Transaction<Database>) {
  await trx
    .selectFrom("config")
    .select("id")
    .where("name", "=", "home_featured_write_lock")
    .orderBy("id", "asc")
    .forUpdate()
    .executeTakeFirstOrThrow();
}

// Caller holds the shared lock before touching video rows.
export async function reconcileFeaturedSelection(
  trx: Transaction<Database>,
  selectedIds?: number[],
  expectedIds?: string,
  actorId: number | null = null,
) {
  const configs = await trx
    .selectFrom("config")
    .select(["name", "value"])
    .where("name", "in", [
      "home_featured_count",
      "home_featured_selection_saved",
    ])
    .orderBy("id", "asc")
    .execute();
  if (
    !configs.some((row) => row.name === "home_featured_selection_saved") &&
    !selectedIds
  )
    return;
  const parsedCount = Number(
    configs.find((row) => row.name === "home_featured_count")?.value ?? 3,
  );
  const count = Number.isInteger(parsedCount)
    ? Math.max(1, Math.min(5, parsedCount))
    : 3;
  const candidates = await trx
    .selectFrom("videos")
    .select("id")
    .where("featured", "=", 0)
    .where(hasActiveFeaturedCategory)
    .where("privacy", "=", 0)
    .where("approved", "=", 1)
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("is_short", "=", 0)
    .where("live_time", "=", 0)
    .where("upload_status", "=", "ready")
    .where("deleted_at", "is", null)
    .orderBy(sql<number>`greatest(publication_date, time)`, "desc")
    .orderBy("id", "desc")
    .limit(count)
    .execute();
  const candidateIds = [
    ...new Set([
      ...candidates.map((video) => video.id),
      ...(selectedIds ?? []),
    ]),
  ];
  const rows = await trx
    .selectFrom("videos")
    .select((eb) => hasActiveFeaturedCategory(eb).as("has_category"))
    .select([
      "id",
      "featured",
      "featured_substitute_id",
      "featured_reserved_position",
      "featured_reserved_at",
      "privacy",
      "approved",
      "converted",
      "is_movie",
      "is_short",
      "live_time",
      "upload_status",
      "deleted_at",
      "time",
      "publication_date",
    ])
    .where((eb) =>
      eb.or([
        eb("featured", ">", 0),
        eb("featured_reserved_position", "is not", null),
        ...(candidateIds.length ? [eb("id", "in", candidateIds)] : []),
      ]),
    )
    .orderBy("id", "asc")
    .forUpdate()
    .execute();
  const initialized = configs.some(
    (row) => row.name === "home_featured_selection_saved",
  );
  const source = initialized
    ? rows.map((row) => ({ ...row, has_category: Boolean(row.has_category) }))
    : rows.map((row) => ({
        ...row,
        has_category: Boolean(row.has_category),
        featured: 0,
        featured_substitute_id: null,
        featured_reserved_position: null,
        featured_reserved_at: null,
      }));
  const next = reconcileFeaturedState(source, count, new Date(), selectedIds);
  if (expectedIds !== undefined) {
    const current = reconcileFeaturedState(source, count, new Date())
      .filter((video) => video.privacy === 0 && video.featured > 0)
      .sort((a, b) => a.featured - b.featured)
      .map((video) => video.id)
      .join(",");
    if (current !== expectedIds)
      throw new Error(
        "Os destaques mudaram. Atualize a página antes de salvar a ordem.",
      );
  }
  // Clear changed links first so transfers cannot violate the unique substitute index.
  for (const [index, video] of next.entries()) {
    if (
      rows[index].featured_substitute_id !== video.featured_substitute_id &&
      rows[index].featured_substitute_id !== null
    ) {
      await trx
        .updateTable("videos")
        .set({ featured_substitute_id: null })
        .where("id", "=", video.id)
        .execute();
    }
  }
  for (const [index, video] of next.entries()) {
    const old = rows[index];
    if (
      old.featured === video.featured &&
      old.featured_substitute_id === video.featured_substitute_id &&
      old.featured_reserved_position === video.featured_reserved_position &&
      old.featured_reserved_at?.getTime() ===
        video.featured_reserved_at?.getTime()
    )
      continue;
    await trx
      .updateTable("videos")
      .set({
        featured: video.featured,
        featured_substitute_id: video.featured_substitute_id,
        featured_reserved_position: video.featured_reserved_position,
        featured_reserved_at: video.featured_reserved_at,
      })
      .where("id", "=", video.id)
      .execute();
    const state = (
      row: Pick<
        typeof video,
        | "featured"
        | "featured_substitute_id"
        | "featured_reserved_position"
        | "featured_reserved_at"
      >,
    ) => ({
      featured: row.featured,
      substituteId: row.featured_substitute_id,
      reservedPosition: row.featured_reserved_position,
      reservedAt: row.featured_reserved_at,
    });
    await recordVideoEvent(trx, video.id, actorId, "featured", {
      changes: changes(state(old), state(video)),
    });
  }
}

export async function synchronizeFeaturedSelection() {
  await getDb()
    .transaction()
    .execute(async (trx) => {
      await lockFeaturedSelection(trx);
      await reconcileFeaturedSelection(trx);
    });
}
