import "server-only";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/db/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import {
  decodeLegacyText,
  extractVimeoId,
  listVideoCategorySummaries,
} from "@/lib/home/catalog";
import { videoWatchHref } from "@/lib/home/navigation";
import { libraryFile } from "@/lib/library/server";
import type { PublicContentKind } from "./contracts";

export async function contentHref(kind: PublicContentKind, id: number) {
  if (kind === "arquivo") return `/biblioteca/arquivo/${id}`;
  const video = await getPrisma().videos.findUnique({
    where: { id },
    select: { vimeo: true, video_location: true },
  });
  if (!video) return null;
  const vimeoId = extractVimeoId(video.vimeo, video.video_location);
  const category = (await listVideoCategorySummaries([id])).get(id);
  return vimeoId && category ? videoWatchHref(category, { vimeoId }) : null;
}

// Publication remains a prerequisite, even after a link has been enabled.
export async function publicContentSource(kind: PublicContentKind, id: number) {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  if (kind === "arquivo") {
    const item = await libraryFile(id);
    if (
      !item ||
      item.post.library_privacy !== "public" ||
      !item.version ||
      item.version.deleted_at
    )
      return null;
    return {
      title: decodeLegacyText(item.post.title),
      description: decodeLegacyText(item.post.description),
      enabled: item.post.public_access,
      version: item.version,
      cover:
        item.post.library_cover_bucket && item.post.library_cover_path
          ? {
              bucket: item.post.library_cover_bucket,
              path: item.post.library_cover_path,
            }
          : null,
      vimeoId: null,
    };
  }
  const video = await getPrisma().videos.findFirst({
    where: {
      id,
      privacy: 0,
      approved: 1,
      converted: { not: 2 },
      is_movie: 0,
      live_time: 0,
      upload_status: "ready",
      deleted_at: null,
      subcategories: {
        some: {
          subcategory: { is_active: true, category: { is_active: true } },
        },
      },
    },
    select: {
      title: true,
      description: true,
      vimeo: true,
      video_location: true,
      public_access: true,
    },
  });
  if (!video || !video.title.trim()) return null;
  const vimeoId = extractVimeoId(video.vimeo, video.video_location);
  if (!vimeoId) return null;
  return {
    title: decodeLegacyText(video.title),
    description: decodeLegacyText(video.description ?? ""),
    enabled: video.public_access,
    version: null,
    cover: null,
    vimeoId,
  };
}

export async function getPublicContent(kind: PublicContentKind, id: number) {
  const item = await publicContentSource(kind, id);
  return item?.enabled ? item : null;
}

export async function publicAccessSetting(kind: PublicContentKind, id: number) {
  const db = getPrisma();
  const item =
    kind === "video"
      ? await db.videos.findUnique({
          where: { id },
          select: { public_access: true },
        })
      : await db.pt_posts.findUnique({
          where: { id },
          select: { public_access: true },
        });
  return item?.public_access ?? false;
}

export async function setPublicAccess(
  kind: PublicContentKind,
  id: number,
  enabled: boolean,
  actorId: number,
) {
  if (
    !Number.isSafeInteger(id) ||
    id < 1 ||
    !Number.isSafeInteger(actorId) ||
    actorId < 1 ||
    typeof enabled !== "boolean"
  )
    throw new Error("Acesso público inválido.");
  if (enabled && !(await publicContentSource(kind, id)))
    throw new Error(
      "Publique o conteúdo com uma categoria ativa antes de liberar o acesso público.",
    );
  await getPrisma().$transaction(
    async (tx: Prisma.TransactionClient) => {
      // Serialize retries and concurrent changes on the same content row.
      const rows =
        kind === "video"
          ? await tx.$queryRaw<
              { public_access: number }[]
            >`SELECT public_access FROM videos WHERE id = ${id} AND deleted_at IS NULL FOR UPDATE`
          : await tx.$queryRaw<
              { public_access: number }[]
            >`SELECT public_access FROM pt_posts WHERE id = ${id} AND library_deleted_at IS NULL FOR UPDATE`;
      if (!rows.length) throw new Error("Conteúdo não encontrado.");
      if (Boolean(rows[0].public_access) === enabled) return;
      const data = {
        public_access: enabled,
        public_access_updated_at: new Date(),
      };
      if (kind === "video") await tx.videos.update({ where: { id }, data });
      else await tx.pt_posts.update({ where: { id }, data });
      await tx.academy_content_events.create({
        data: {
          id: randomUUID(),
          content_type: kind === "video" ? "video" : "file",
          content_id: id,
          actor_id: actorId,
          source: "studio",
          action: "public-access",
          metadata: {
            changes: { public_access: { before: !enabled, after: enabled } },
          },
        },
      });
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}
