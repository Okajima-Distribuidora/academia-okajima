import "server-only";
import { randomUUID } from "node:crypto";
import type { Transaction } from "kysely";
import type { Database } from "@/lib/db/types";
import type { Prisma } from "@/lib/generated/prisma/client";

export type AuditActor = number | null;
function assertIdentity(id: number, actorId: AuditActor) {
  if (
    !Number.isSafeInteger(id) ||
    id < 1 ||
    (actorId !== null && (!Number.isSafeInteger(actorId) || actorId < 1))
  ) {
    throw new Error("Identidade de auditoria inválida.");
  }
}
export function changes(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
) {
  const result: Record<string, { before: unknown; after: unknown }> = {};
  for (const key of new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ])) {
    const old = before?.[key] ?? null;
    const next = after?.[key] ?? null;
    if (JSON.stringify(old) !== JSON.stringify(next))
      result[key] = { before: old, after: next };
  }
  return result;
}
export async function recordVideoEvent(
  tx: Transaction<Database>,
  id: number,
  actorId: AuditActor,
  action: string,
  metadata: Record<string, unknown>,
) {
  assertIdentity(id, actorId);
  await tx
    .insertInto("academy_content_events")
    .values({
      id: randomUUID(),
      content_type: "video",
      content_id: id,
      actor_id: actorId,
      source: actorId === null ? "system" : "studio",
      action,
      metadata: JSON.stringify(metadata),
    })
    .execute();
}
export async function videoSnapshot(tx: Transaction<Database>, id: number) {
  const video = await tx
    .selectFrom("videos")
    .select([
      "title",
      "description",
      "privacy",
      "active",
      "upload_status",
      "thumbnail",
      "duration",
      "featured",
      "featured_substitute_id",
      "featured_reserved_position",
      "featured_reserved_at",
      "approved",
      "converted",
    ])
    .where("id", "=", id)
    .forUpdate()
    .executeTakeFirst();
  if (!video) return null;
  const links = await tx
    .selectFrom("academy_video_subcategories")
    .select("subcategory_id")
    .where("video_id", "=", id)
    .orderBy("subcategory_id")
    .execute();
  return { ...video, subcategoryIds: links.map((link) => link.subcategory_id) };
}
export async function auditVideoChange(
  tx: Transaction<Database>,
  id: number,
  actorId: AuditActor,
  action: string,
  before: Awaited<ReturnType<typeof videoSnapshot>>,
) {
  const diff = changes(before, await videoSnapshot(tx, id));
  if (Object.keys(diff).length)
    await recordVideoEvent(tx, id, actorId, action, { changes: diff });
}
export async function fileSnapshot(tx: Prisma.TransactionClient, id: number) {
  const post = await tx.pt_posts.findUnique({
    where: { id },
    select: {
      title: true,
      description: true,
      tags: true,
      active: true,
      library_privacy: true,
      library_version_id: true,
      library_cover_path: true,
      library_archived_at: true,
      library_deleted_at: true,
    },
  });
  if (!post) return null;
  const links = await tx.academy_library_subcategories.findMany({
    where: { post_id: id },
    orderBy: { subcategory_id: "asc" },
    select: { subcategory_id: true },
  });
  const versions = await tx.academy_library_versions.findMany({
    where: { post_id: id },
    orderBy: { number: "asc" },
    select: { id: true, number: true, status: true },
  });
  const uploads = await tx.academy_library_uploads.findMany({
    where: { post_id: id },
    orderBy: { id: "asc" },
    select: { id: true, kind: true, status: true },
  });
  return {
    ...post,
    subcategoryIds: links.map((link) => link.subcategory_id),
    versions,
    uploads,
  };
}
export async function auditFileChange(
  tx: Prisma.TransactionClient,
  id: number,
  actorId: AuditActor,
  action: string,
  before: Awaited<ReturnType<typeof fileSnapshot>>,
) {
  const diff = changes(before, await fileSnapshot(tx, id));
  if (!Object.keys(diff).length) return;
  await recordFileEvent(tx, id, actorId, action, { changes: diff });
}

export async function recordFileEvent(
  tx: Prisma.TransactionClient,
  id: number,
  actorId: AuditActor,
  action: string,
  metadata: Record<string, unknown>,
) {
  assertIdentity(id, actorId);
  await tx.academy_content_events.create({
    data: {
      id: randomUUID(),
      content_type: "file",
      content_id: id,
      actor_id: actorId,
      source: actorId === null ? "system" : "studio",
      action,
      metadata: JSON.parse(JSON.stringify(metadata)) as Prisma.InputJsonValue,
    },
  });
}
