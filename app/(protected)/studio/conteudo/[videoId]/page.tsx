import type { Metadata } from "next";
import { revalidatePath, updateTag } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VideoDetailsEditor } from "@/components/studio/content/video-details-editor";
import { VideoEditorLoading } from "@/components/studio/content/video-editor-loading";
import type { StudioVideoEditorSection } from "@/components/studio/layout/studio-sidebar-context";
import { PublicAccessSettings } from "@/components/studio/public-access-settings";
import { requireStudioUser } from "@/lib/auth/session";
import { listStudioCategories } from "@/lib/studio/categories";
import {
  deleteStudioVideo,
  getStudioVideoDetails,
  updateStudioVideoDetails,
  updateStudioVideoPrivacy,
} from "@/lib/studio/content";
import { updateStudioVideoCategories } from "@/lib/studio/content/categories";
import { VideoCategoryRequiredError } from "@/lib/studio/content/category-privacy";
import { FeaturedPrivacyConfirmationError } from "@/lib/studio/content/featured-privacy";

export const metadata: Metadata = {
  title: "Detalhes do vídeo | Academia Studio",
};

export default async function StudioVideoDetailsPage({
  params,
  searchParams,
}: PageProps<"/studio/conteudo/[videoId]">) {
  await requireStudioUser();
  const { videoId } = await params;
  const query = await searchParams;
  const initialSection: StudioVideoEditorSection =
    query.aba === "comentarios"
      ? "comments"
      : query.aba === "analises"
        ? "analytics"
        : query.aba === "categorias"
          ? "categories"
          : "details";
  const requestedPage = Number(query.pagina ?? 1);
  return (
    <Suspense
      key={`${videoId}:${initialSection}:${requestedPage}`}
      fallback={<VideoEditorLoading section={initialSection} />}
    >
      <VideoEditorPageContent
        videoId={videoId}
        initialSection={initialSection}
        requestedPage={requestedPage}
      />
    </Suspense>
  );
}

async function VideoEditorPageContent({
  videoId,
  initialSection,
  requestedPage,
}: {
  videoId: string;
  initialSection: StudioVideoEditorSection;
  requestedPage: number;
}) {
  const video = await getStudioVideoDetails(videoId, requestedPage);

  if (!video) notFound();
  const categories =
    initialSection === "categories" ? await listStudioCategories() : [];

  async function saveCategoriesAction(ids: number[]) {
    "use server";
    const actor = await requireStudioUser();
    try {
      await updateStudioVideoCategories(
        videoId,
        ids,
        undefined,
        Number(actor.id),
      );
      revalidatePath("/", "layout");
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível salvar as categorias.",
      };
    }
  }

  async function updateVideoAction(formData: FormData) {
    "use server";

    const actor = await requireStudioUser();
    try {
      await updateStudioVideoDetails(videoId, formData, Number(actor.id));
    } catch (error) {
      if (error instanceof FeaturedPrivacyConfirmationError)
        return { ok: false, message: error.message };
      throw error;
    }
    revalidatePath("/", "layout");
    return { ok: true };
  }

  async function deleteVideoAction() {
    "use server";
    const actor = await requireStudioUser();
    try {
      if (!(await deleteStudioVideo(videoId, Number(actor.id))))
        return { ok: false, message: "Vídeo não encontrado." };
      revalidatePath("/", "layout");
      return { ok: true };
    } catch {
      return {
        ok: false,
        message: "Não foi possível excluir o vídeo. Tente novamente.",
      };
    }
  }

  async function syncThumbnailAction() {
    "use server";
    await requireStudioUser();
    const current = await getStudioVideoDetails(videoId);
    if (!current?.vimeoId || !current.thumbnailCacheStale) return false;
    updateTag(`vimeo-video:${current.vimeoId}`);
    return true;
  }

  async function updatePrivacyAction(
    privacy: number,
    confirmFeatured: boolean,
    removeFeatured: boolean,
  ) {
    "use server";
    const actor = await requireStudioUser();
    if (
      (privacy !== 0 && privacy !== 1 && privacy !== 2) ||
      typeof confirmFeatured !== "boolean" ||
      typeof removeFeatured !== "boolean"
    )
      return { ok: false, message: "Privacidade inválida." };
    try {
      if (
        !(await updateStudioVideoPrivacy(
          videoId,
          privacy,
          {
            confirmFeatured,
            removeFeatured,
          },
          Number(actor.id),
        ))
      )
        return { ok: false, message: "Vídeo não encontrado." };
      revalidatePath("/", "layout");
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof FeaturedPrivacyConfirmationError ||
          error instanceof VideoCategoryRequiredError
            ? error.message
            : "Não foi possível salvar a privacidade.",
      };
    }
  }

  return (
    <VideoDetailsEditor
      publicAccessControl={<PublicAccessSettings kind="video" id={video.id} />}
      video={video}
      availableCategories={categories}
      saveCategoriesAction={saveCategoriesAction}
      initialSection={initialSection}
      updateVideoAction={updateVideoAction}
      deleteVideoAction={deleteVideoAction}
      updatePrivacyAction={updatePrivacyAction}
      syncThumbnailAction={syncThumbnailAction}
    />
  );
}
