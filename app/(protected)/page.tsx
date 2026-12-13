import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProtectedContentLoading } from "@/components/home/protected-shell-loading";
import { HomeContent } from "@/components/home/home-content";
import { ShortsFeed } from "@/components/home/shorts-feed";
import { ShortsPageSkeleton } from "@/components/home/shorts-loading";
import { requireUser } from "@/lib/auth/session";
import { getHomeCatalog, searchHomeVideos } from "@/lib/home/catalog";
import { getHomeSection, normalizeHomeSearch } from "@/lib/home/navigation";
import { listShorts } from "@/lib/home/shorts";

export async function generateMetadata({
  searchParams,
}: PageProps<"/">): Promise<Metadata> {
  const params = await searchParams;
  const section = getHomeSection(
    Array.isArray(params.secao) ? params.secao[0] : params.secao,
  );
  const query = normalizeHomeSearch(
    Array.isArray(params.q) ? params.q[0] : params.q,
  );

  return { title: section.id === "shorts" && !query ? "Shorts" : "Início" };
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const shorts = params.secao === "shorts" && !params.q;
  return (
    <Suspense
      key={JSON.stringify(params)}
      fallback={shorts ? <ShortsPageSkeleton /> : <ProtectedContentLoading />}
    >
      <HomePageContent searchParams={Promise.resolve(params)} />
    </Suspense>
  );
}

async function HomePageContent({
  searchParams,
}: Pick<PageProps<"/">, "searchParams">) {
  // The page guards its own data; the parent layout is not an authorization boundary.
  const params = await searchParams;
  const section = getHomeSection(
    Array.isArray(params.secao) ? params.secao[0] : params.secao,
  );
  const query = normalizeHomeSearch(
    Array.isArray(params.q) ? params.q[0] : params.q,
  );
  if (section.id === "biblioteca") redirect("/biblioteca");
  if (section.id === "shorts" && !query) {
    return (
      <Suspense key="shorts" fallback={<ShortsPageSkeleton />}>
        <ShortsPageContent
          initialVideoId={
            Array.isArray(params.short) ? params.short[0] : params.short
          }
        />
      </Suspense>
    );
  }
  await requireUser();
  const catalog =
    !query && (section.id === "home" || section.id === "categoria")
      ? await getHomeCatalog()
      : null;
  const searchResults = query ? await searchHomeVideos(query, 24) : [];

  return (
    <HomeContent
      section={section}
      query={query}
      catalog={catalog}
      libraryPages={null}
      searchResults={searchResults}
    />
  );
}

async function ShortsPageContent({
  initialVideoId,
}: {
  initialVideoId?: string;
}) {
  const user = await requireUser();
  const videos = await listShorts();
  return (
    <ShortsFeed
      key={initialVideoId ?? "first"}
      initialVideoId={initialVideoId}
      videos={videos}
      viewerInitials={user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")}
      isStudioAdmin={user.isStudioAdmin}
    />
  );
}
