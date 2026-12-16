import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { VideoWatchContent } from "@/components/home/video-watch-content";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getVideoWatchPage,
  normalizeCategoryRoute,
  normalizeVimeoWatchId,
} from "@/lib/home/catalog";
import { getVideoProgress } from "@/lib/home/video-progress";
import { listComplementaryMaterials } from "@/lib/library/complementary-materials";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[categoryRoute]/watch">): Promise<Metadata> {
  const [{ categoryRoute }, query] = await Promise.all([params, searchParams]);
  const categorySlug = normalizeCategoryRoute(categoryRoute);
  const vimeoId = normalizeVimeoWatchId(
    Array.isArray(query.v) ? query.v[0] : query.v,
  );
  if (!categorySlug || !vimeoId) return { title: "Vídeo" };

  const page = await getVideoWatchPage(categorySlug, vimeoId);
  return { title: page?.video.title ?? "Vídeo" };
}

export default async function VideoWatchRoute({
  params,
  searchParams,
}: PageProps<"/[categoryRoute]/watch">) {
  const [{ categoryRoute }, query] = await Promise.all([params, searchParams]);
  const categorySlug = normalizeCategoryRoute(categoryRoute);
  const vimeoId = normalizeVimeoWatchId(
    Array.isArray(query.v) ? query.v[0] : query.v,
  );
  const autoPlay =
    (Array.isArray(query.autoplay) ? query.autoplay[0] : query.autoplay) ===
    "1";
  if (!categorySlug || !vimeoId) notFound();

  const user = await getCurrentUser();
  const page = await getVideoWatchPage(
    categorySlug,
    vimeoId,
    user ? Number(user.id) : undefined,
    user?.isStudioAdmin ?? false,
  );
  if (!page) notFound();

  const [progress, materials] = await Promise.all([
    user
      ? getVideoProgress({
          userId: Number(user.id),
          videoId: page.video.id,
        })
      : Promise.resolve(null),
    listComplementaryMaterials({
      categoryIds: [Number(page.category.id)],
      subcategoryIds: page.subcategories.map((sub) => Number(sub.id)),
      publicOnly: !user,
    }),
  ]);

  return (
    <VideoWatchContent
      page={page}
      materials={materials}
      viewer={user ? { name: user.name, rca: user.codigorca } : undefined}
      guest={!user}
      resumePositionSeconds={progress?.resumePositionSeconds ?? 0}
      videoCompleted={!!progress?.completedAt}
      isStudioAdmin={user?.isStudioAdmin ?? false}
      autoPlay={!!user && autoPlay}
    />
  );
}
