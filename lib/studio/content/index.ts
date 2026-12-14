import "server-only";

import { sql } from "kysely";
import { auditVideoChange, videoSnapshot } from "@/lib/audit/content";
import { auditVimeoChange } from "@/lib/audit/vimeo";
import { getDb } from "@/lib/db";
import type { VideoUploadStatus } from "@/lib/db/types";
import {
  decodeLegacyText,
  extractVimeoId,
  listVideoCategorySummaries,
  listVideoCommentsPage,
  VIDEO_COMMENTS_PAGE_SIZE,
  type VideoComment,
} from "@/lib/home/catalog";
import { videoWatchHref } from "@/lib/home/navigation";
import { absoluteSiteUrl } from "@/lib/site-url";
import type {
  StudioContentItem,
  StudioContentPage,
  StudioContentType,
  StudioVideoPrivacy,
} from "@/lib/studio/content/contracts";
import {
  getStudioVideoWarnings,
  type StudioVideoWarning,
} from "@/lib/studio/content/warnings";
import { hasActiveFeaturedCategory } from "@/lib/studio/featured/category-eligibility";
import {
  lockFeaturedSelection,
  reconcileFeaturedSelection,
} from "@/lib/studio/featured/replacements";
import { deleteVimeoVideo } from "@/lib/vimeo/uploads";
import {
  getVimeoVideoPresentation,
  listVimeoVideoThumbnails,
  type VimeoVideoThumbnail,
} from "@/lib/vimeo/videos";
import {
  requiresVideoCategory,
  VideoCategoryRequiredError,
} from "./category-privacy";
import { privatizeUncategorizedVideos } from "./category-privacy-server";
import {
  type FeaturedPrivacyDecision,
  featuredPrivacyUpdate,
} from "./featured-privacy";
import { filterStudioContent } from "./filter-query";
import { emptyContentFilters, type StudioContentFilters } from "./filters";

export const STUDIO_CONTENT_PAGE_SIZE = 30;

export type {
  StudioContentItem,
  StudioContentPage,
  StudioContentType,
} from "@/lib/studio/content/contracts";

export interface StudioVideoDetails {
  requiresCategory: boolean;
  thumbnailCacheStale: boolean;
  watchHref: string | null;
  id: number;
  publicId: string;
  title: string;
  description: string;
  duration: string;
  privacy: number;
  featured: number;
  visibilityLabel: string;
  statusLabel: string;
  dateLabel: string;
  views: number;
  comments: number;
  likes: number;
  vimeoId: string | null;
  thumbnailUrl: string | null;
  thumbnails: VimeoVideoThumbnail[];
  selectedSubcategoryId: number | null;
  categoryLabel: string | null;
  commentsList: VideoComment[];
  commentsPage: number;
  commentsTotalPages: number;
  commentsPageSize: number;
  categories: { id: number; categoryName: string; subcategoryName: string }[];
  warnings: StudioVideoWarning[];
}

export function getStudioContentType(
  value: string | string[] | undefined,
): StudioContentType {
  return (Array.isArray(value) ? value[0] : value) === "shorts"
    ? "shorts"
    : "videos";
}

export function getStudioContentPage(
  value: string | string[] | undefined,
): number {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const page = Number.parseInt(rawValue ?? "1", 10);

  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function formatStudioContentDate(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "Sem data";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(timestamp * 1000));
}

export function getStudioVisibilityLabel(privacy: number): string {
  if (privacy === 0) return "Público";
  if (privacy === 1) return "Privado";
  return "Não listado";
}

function readOptionalText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readOptionalNumber(formData: FormData, key: string): number | null {
  const value = readOptionalText(formData, key);
  if (!value) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function normalizeEditablePrivacy(value: number): StudioVideoPrivacy {
  return value === 2 ? 2 : value === 1 ? 1 : 0;
}

export function getStudioStatusLabel(privacy: number): string {
  return getStudioVisibilityLabel(privacy);
}

export async function listStudioContent(
  type: StudioContentType,
  requestedPage = 1,
  options: {
    resolveVimeoPresentation?: boolean;
    filters?: StudioContentFilters;
  } = {},
): Promise<StudioContentPage> {
  const isShort = type === "shorts" ? 1 : 0;
  const db = getDb();
  const baseQuery = filterStudioContent(
    db
      .selectFrom("videos")
      .where("videos.converted", "!=", 2)
      .where("videos.is_movie", "=", 0)
      .where("videos.live_time", "=", 0)
      .where("videos.is_short", "=", isShort)
      .where("videos.upload_status", "!=", "deleted")
      .where("videos.deleted_at", "is", null),
    options.filters ?? emptyContentFilters,
  );
  const totalRow = await baseQuery
    .select(({ fn }) => fn.countAll<number>().as("total"))
    .executeTakeFirst();
  const totalItems = Number(totalRow?.total ?? 0);
  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / STUDIO_CONTENT_PAGE_SIZE),
  );
  const page = Math.min(Math.max(1, requestedPage), totalPages);

  let contentQuery = baseQuery
    .select([
      "videos.id",
      "videos.video_id",
      "videos.title",
      "videos.description",
      "videos.thumbnail",
      "videos.duration",
      "videos.size",
      "videos.vimeo",
      "videos.video_location",
      "videos.time",
      "videos.publication_date",
      "videos.views",
      "videos.privacy",
      "videos.is_short",
      "videos.featured",
      "videos.approved",
      "videos.active",
      "videos.upload_status",
      "videos.upload_started_at",
      "videos.upload_status_updated_at",
      "videos.processing_started_at",
      "videos.ready_at",
      "videos.cancelled_at",
    ])
    .select((eb) =>
      eb
        .selectFrom("comments")
        .select(({ fn }) => fn.countAll<number>().as("total"))
        .whereRef("comments.video_id", "=", "videos.id")
        .as("comments"),
    )
    .select((eb) =>
      eb
        .selectFrom("likes_dislikes")
        .select(({ fn }) => fn.countAll<number>().as("total"))
        .whereRef("likes_dislikes.video_id", "=", "videos.id")
        .where("likes_dislikes.type", "=", 1)
        .as("likes"),
    )
    .select((eb) =>
      eb
        .selectFrom("academy_video_subcategories")
        .select(({ fn }) => fn.countAll<number>().as("total"))
        .whereRef("academy_video_subcategories.video_id", "=", "videos.id")
        .as("categoryLinks"),
    );

  contentQuery = contentQuery
    .orderBy(
      sql<number>`greatest(${sql.ref("videos.publication_date")}, ${sql.ref("videos.time")})`,
      "desc",
    )
    .orderBy("videos.id", "desc");

  const rows = await contentQuery
    .limit(STUDIO_CONTENT_PAGE_SIZE)
    .offset((page - 1) * STUDIO_CONTENT_PAGE_SIZE)
    .execute();

  const subcategoryLinks =
    rows.length > 0
      ? await db
          .selectFrom("academy_video_subcategories")
          .select(["video_id", "subcategory_id"])
          .where(
            "video_id",
            "in",
            rows.map((video) => video.id),
          )
          .execute()
      : [];
  const subcategoryIdsByVideo = new Map<number, number[]>();
  for (const link of subcategoryLinks) {
    const current = subcategoryIdsByVideo.get(link.video_id) ?? [];
    current.push(link.subcategory_id);
    subcategoryIdsByVideo.set(link.video_id, current);
  }

  const shouldResolveVimeo = options.resolveVimeoPresentation ?? true;
  const categories = await listVideoCategorySummaries(
    rows.map((video) => video.id),
  );
  const items = await Promise.all(
    rows.map(async (video) => {
      const vimeoId = extractVimeoId(video.vimeo, video.video_location);
      const vimeo =
        shouldResolveVimeo && vimeoId
          ? await getVimeoVideoPresentation(vimeoId)
          : null;
      const date = Math.max(video.publication_date, video.time);
      const uploadStatus = video.upload_status;
      const isPending =
        uploadStatus === "uploading" || uploadStatus === "processing";
      const description = decodeLegacyText(video.description?.trim() ?? "");
      const thumbnailUrl =
        vimeo?.thumbnailUrl ?? getPersistedThumbnailUrl(video.thumbnail);

      return {
        id: video.id,
        publicId: video.video_id,
        title: decodeLegacyText(video.title.trim()) || "Sem título",
        description: description || "Sem descrição",
        duration: video.duration.trim(),
        privacy: normalizeEditablePrivacy(video.privacy),
        requiresCategory: requiresVideoCategory(
          type === "shorts",
          categories.has(video.id),
        ),
        featured: video.featured,
        visibilityLabel: isPending
          ? "Pendente"
          : getStudioVisibilityLabel(video.privacy),
        dateLabel: formatStudioContentDate(date),
        statusLabel: getUploadStatusLabel(uploadStatus, video.privacy),
        views: Math.max(0, video.views),
        comments: Number(video.comments ?? 0),
        likes: Number(video.likes ?? 0),
        thumbnailUrl,
        fileSize: Number(video.size),
        subcategoryIds: subcategoryIdsByVideo.get(video.id) ?? [],
        vimeoId,
        watchHref:
          vimeoId && uploadStatus === "ready" && categories.get(video.id)?.slug
            ? videoWatchHref(
                { slug: categories.get(video.id)!.slug },
                { vimeoId },
              )
            : null,
        uploadStatus,
        uploadStartedAt: video.upload_started_at.toISOString(),
        uploadStatusUpdatedAt: video.upload_status_updated_at.toISOString(),
        processingStartedAt: video.processing_started_at?.toISOString() ?? null,
        readyAt: video.ready_at?.toISOString() ?? null,
        cancelledAt: video.cancelled_at?.toISOString() ?? null,
        warnings: getStudioVideoWarnings({
          hasCategory: type === "shorts" || categories.has(video.id),
          description,
        }),
      };
    }),
  );

  return {
    items,
    page,
    pageSize: STUDIO_CONTENT_PAGE_SIZE,
    totalItems,
    totalPages,
  };
}

export async function updateStudioVideoPrivacy(
  publicId: string,
  privacy: StudioVideoPrivacy,
  decision: FeaturedPrivacyDecision = {},
  actorId: number | null = null,
): Promise<boolean> {
  return getDb()
    .transaction()
    .execute(async (trx) => {
      await lockFeaturedSelection(trx);
      await reconcileFeaturedSelection(trx);
      const video = await trx
        .selectFrom("videos")
        .select(["id", "featured", "privacy", "is_short"])
        .select((eb) => hasActiveFeaturedCategory(eb).as("hasCategory"))
        .where("video_id", "=", publicId)
        .where("converted", "!=", 2)
        .where("is_movie", "=", 0)
        .where("live_time", "=", 0)
        .forUpdate()
        .executeTakeFirst();

      if (!video) return false;

      if (
        privacy !== 1 &&
        requiresVideoCategory(video.is_short === 1, Boolean(video.hasCategory))
      ) {
        throw new VideoCategoryRequiredError();
      }

      const before = await videoSnapshot(trx, video.id);
      await trx
        .updateTable("videos")
        .set({
          privacy,
          ...featuredPrivacyUpdate(
            privacy,
            video.featured,
            decision,
            video.privacy,
          ),
        })
        .where("id", "=", video.id)
        .executeTakeFirst();

      await reconcileFeaturedSelection(trx);
      await auditVideoChange(trx, video.id, actorId, "visibility", before);
      return true;
    });
}

function getUploadStatusLabel(
  uploadStatus: VideoUploadStatus,
  privacy: number,
) {
  if (uploadStatus === "uploading") return "Enviando";
  if (uploadStatus === "processing") return "Processando";
  if (uploadStatus === "cancelled") return "Envio cancelado";
  if (uploadStatus === "deleted") return "Apagado";
  return getStudioStatusLabel(privacy);
}

function getPersistedThumbnailUrl(thumbnail: string): string | null {
  if (thumbnail === "upload/photos/thumbnail.jpg") return null;
  return /^https?:\/\//i.test(thumbnail) ? thumbnail : null;
}

export async function getStudioVideoDetails(
  publicId: string,
  requestedCommentsPage = 1,
): Promise<StudioVideoDetails | null> {
  const video = await getDb()
    .selectFrom("videos")
    .select([
      "videos.id",
      "videos.video_id",
      "videos.title",
      "videos.description",
      "videos.thumbnail",
      "videos.duration",
      "videos.vimeo",
      "videos.video_location",
      "videos.time",
      "videos.publication_date",
      "videos.views",
      "videos.privacy",
      "videos.featured",
      "videos.is_short",
      "videos.approved",
      "videos.active",
    ])
    .select((eb) =>
      eb
        .selectFrom("comments")
        .select(({ fn }) => fn.countAll<number>().as("total"))
        .whereRef("comments.video_id", "=", "videos.id")
        .as("comments"),
    )
    .select((eb) =>
      eb
        .selectFrom("likes_dislikes")
        .select(({ fn }) => fn.countAll<number>().as("total"))
        .whereRef("likes_dislikes.video_id", "=", "videos.id")
        .where("likes_dislikes.type", "=", 1)
        .as("likes"),
    )
    .where("videos.video_id", "=", publicId)
    .where("videos.converted", "!=", 2)
    .where("videos.is_movie", "=", 0)
    .where("videos.live_time", "=", 0)
    .where("videos.upload_status", "!=", "deleted")
    .where("videos.deleted_at", "is", null)
    .executeTakeFirst();

  if (!video) return null;

  const categories = await getDb()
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
    .select([
      "academy_video_subcategories.subcategory_id",
      "academy_categories.name as categoryName",
      "academy_subcategories.name as subcategoryName",
    ])
    .where("academy_video_subcategories.video_id", "=", video.id)
    .orderBy("academy_categories.sort_order", "asc")
    .orderBy("academy_subcategories.sort_order", "asc")
    .orderBy("academy_subcategories.name", "asc")
    .execute();
  const selectedSubcategory = categories[0];
  const watchCategory = (await listVideoCategorySummaries([video.id])).get(
    video.id,
  );
  const commentsTotalPages = Math.max(
    1,
    Math.ceil(Number(video.comments ?? 0) / VIDEO_COMMENTS_PAGE_SIZE),
  );
  const commentsPage = Math.min(
    commentsTotalPages,
    Math.max(
      1,
      Number.isSafeInteger(requestedCommentsPage) ? requestedCommentsPage : 1,
    ),
  );
  const commentsPromise = listVideoCommentsPage({
    videoId: video.id,
    includeHidden: true,
    offset: (commentsPage - 1) * VIDEO_COMMENTS_PAGE_SIZE,
  });
  const vimeoId = extractVimeoId(video.vimeo, video.video_location);
  const [vimeo, thumbnails, commentsList] = vimeoId
    ? await Promise.all([
        getVimeoVideoPresentation(vimeoId),
        listVimeoVideoThumbnails(vimeoId),
        commentsPromise,
      ])
    : [null, [], await commentsPromise];
  const date = Math.max(video.publication_date, video.time);
  const description = decodeLegacyText(video.description?.trim() ?? "");
  const thumbnailUrl =
    thumbnails.find((thumbnail) => thumbnail.active)?.thumbnailUrl ??
    vimeo?.thumbnailUrl ??
    getPersistedThumbnailUrl(video.thumbnail);

  return {
    thumbnailCacheStale: Boolean(
      thumbnails.find((thumbnail) => thumbnail.active)?.thumbnailUrl &&
        thumbnails.find((thumbnail) => thumbnail.active)?.thumbnailUrl !==
          vimeo?.thumbnailUrl,
    ),
    id: video.id,
    publicId: video.video_id,
    title: decodeLegacyText(video.title.trim()) || "Sem título",
    description,
    duration: video.duration.trim(),
    privacy: normalizeEditablePrivacy(video.privacy),
    requiresCategory: requiresVideoCategory(
      video.is_short === 1,
      Boolean(watchCategory),
    ),
    featured: video.featured,
    visibilityLabel: getStudioVisibilityLabel(video.privacy),
    dateLabel: formatStudioContentDate(date),
    statusLabel: getStudioStatusLabel(video.privacy),
    views: Math.max(0, video.views),
    comments: Number(video.comments ?? 0),
    likes: Number(video.likes ?? 0),
    vimeoId,
    thumbnailUrl,
    thumbnails,
    selectedSubcategoryId: selectedSubcategory?.subcategory_id ?? null,
    watchHref:
      vimeoId && watchCategory?.slug
        ? absoluteSiteUrl(
            videoWatchHref({ slug: watchCategory.slug }, { vimeoId }),
          )
        : null,
    categoryLabel: selectedSubcategory
      ? `${decodeLegacyText(selectedSubcategory.categoryName.trim())} / ${decodeLegacyText(selectedSubcategory.subcategoryName.trim())}`
      : null,
    commentsList: commentsList.comments,
    commentsPage,
    commentsTotalPages,
    commentsPageSize: VIDEO_COMMENTS_PAGE_SIZE,
    categories: categories.map((category) => ({
      id: category.subcategory_id,
      categoryName: decodeLegacyText(category.categoryName.trim()),
      subcategoryName: decodeLegacyText(category.subcategoryName.trim()),
    })),
    warnings: getStudioVideoWarnings({
      hasCategory: video.is_short === 1 || Boolean(watchCategory),
      description,
    }),
  };
}

export async function getStudioVideoDownload(publicId: string) {
  const video = await getDb()
    .selectFrom("videos")
    .select(["title", "vimeo", "video_location"])
    .where("video_id", "=", publicId)
    .where("upload_status", "=", "ready")
    .where("deleted_at", "is", null)
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0)
    .executeTakeFirst();
  return video
    ? {
        title: decodeLegacyText(video.title),
        vimeoId: extractVimeoId(video.vimeo, video.video_location),
      }
    : null;
}

export async function deleteStudioVideo(
  publicId: string,
  actorId: number | null = null,
): Promise<boolean> {
  const db = getDb();
  const video = await db
    .selectFrom("videos")
    .select(["id", "vimeo", "video_location", "upload_status", "deleted_at"])
    .where("video_id", "=", publicId)
    .where("converted", "!=", 2)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0)
    .executeTakeFirst();

  if (!video) return false;
  if (video.upload_status === "deleted" || video.deleted_at) return true;

  const vimeoId = extractVimeoId(video.vimeo, video.video_location);
  if (vimeoId)
    await auditVimeoChange(publicId, actorId, "vimeo-delete", () =>
      deleteVimeoVideo(vimeoId),
    );

  const now = new Date();
  await db.transaction().execute(async (trx) => {
    await lockFeaturedSelection(trx);
    const before = await videoSnapshot(trx, video.id);
    await trx
      .updateTable("videos")
      .set({
        active: 0,
        upload_status: "deleted",
        upload_status_updated_at: now,
        deleted_at: now,
      })
      .where("id", "=", video.id)
      .where("upload_status", "=", video.upload_status)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    await reconcileFeaturedSelection(trx);
    await auditVideoChange(trx, video.id, actorId, "delete", before);
  });

  return true;
}

export async function updateStudioVideoDetails(
  publicId: string,
  formData: FormData,
  actorId: number | null = null,
): Promise<void> {
  const title = readOptionalText(formData, "title").slice(0, 100);
  const description = readOptionalText(formData, "description");
  const shouldUpdateSubcategory = formData.has("subcategoryId");
  const subcategoryId = readOptionalNumber(formData, "subcategoryId");

  if (!title) {
    throw new Error("Título obrigatório.");
  }

  const db = getDb();
  const video = await db
    .selectFrom("videos")
    .select(["id"])
    .where("video_id", "=", publicId)
    .executeTakeFirst();

  if (!video) {
    throw new Error("Vídeo não encontrado.");
  }

  const safeSubcategoryId =
    shouldUpdateSubcategory && subcategoryId
      ? await db
          .selectFrom("academy_subcategories")
          .select("id")
          .where("id", "=", subcategoryId)
          .executeTakeFirst()
      : null;

  await db.transaction().execute(async (trx) => {
    await lockFeaturedSelection(trx);
    await reconcileFeaturedSelection(trx);
    const before = await videoSnapshot(trx, video.id);
    await trx
      .updateTable("videos")
      .set({
        title,
        description,
      })
      .where("id", "=", video.id)
      .executeTakeFirst();

    if (shouldUpdateSubcategory) {
      await trx
        .deleteFrom("academy_video_subcategories")
        .where("video_id", "=", video.id)
        .execute();

      if (safeSubcategoryId) {
        await trx
          .insertInto("academy_video_subcategories")
          .values({
            video_id: video.id,
            subcategory_id: safeSubcategoryId.id,
            created_at: new Date(),
          })
          .executeTakeFirst();
      }
    }
    await privatizeUncategorizedVideos(trx, [video.id], actorId);
    await reconcileFeaturedSelection(trx);
    await auditVideoChange(trx, video.id, actorId, "details", before);
  });
}
