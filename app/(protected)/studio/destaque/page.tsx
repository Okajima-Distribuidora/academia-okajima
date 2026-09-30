import type { Metadata } from "next";
import { revalidatePath } from "next/cache";

import { FeaturedManager } from "@/components/studio/featured/featured-manager";
import { StudioPageFrame } from "@/components/studio/layout/studio-page-frame";
import { requireStudioUser } from "@/lib/auth/session";
import { listFeaturedVideoRows } from "@/lib/home/catalog";
import {
  getStudioFeaturedSettings,
  listStudioFeaturedVideos,
  updateStudioFeaturedSettings,
  updateStudioFeaturedVideos,
} from "@/lib/studio/featured";
import { synchronizeFeaturedSelection } from "@/lib/studio/featured/replacements";

export const metadata: Metadata = { title: "Destaque | Academia Studio" };

export default async function StudioFeaturedPage() {
  await requireStudioUser();
  await synchronizeFeaturedSelection();
  const [settings, videos] = await Promise.all([
    getStudioFeaturedSettings(),
    listStudioFeaturedVideos(),
  ]);
  const featuredRows = await listFeaturedVideoRows(settings);
  const featuredIds = featuredRows.map((video) => video.id);

  async function updateSettingsAction(formData: FormData) {
    "use server";

    const actor = await requireStudioUser();
    await updateStudioFeaturedSettings(formData, Number(actor.id));
    revalidatePath("/");
    revalidatePath("/studio/destaque");
  }

  async function updateVideosAction(formData: FormData) {
    "use server";

    const actor = await requireStudioUser();
    await updateStudioFeaturedVideos(formData, Number(actor.id));
    revalidatePath("/");
    revalidatePath("/studio/destaque");
  }

  return (
    <StudioPageFrame>
      <FeaturedManager
        key={`${settings.count}:${settings.intervalSeconds}:${featuredIds.join(",")}`}
        initialSelectedIds={featuredIds}
        settings={settings}
        videos={videos}
        updateSettingsAction={updateSettingsAction}
        updateVideosAction={updateVideosAction}
      />
    </StudioPageFrame>
  );
}
