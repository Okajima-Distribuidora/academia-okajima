"use client";

import { IconChartBar, IconPencil, IconVideo } from "@tabler/icons-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { RecentVideoCardContent } from "@/components/home/recent-video-card-content";
import { VideoShareDialog } from "@/components/home/short-share-dialog";
import { VideoComments } from "@/components/home/video-comments";
import { VideoProgressPlayer } from "@/components/home/video-progress-player";
import { VideoReactions } from "@/components/home/video-reactions";
import { ComplementaryMaterialsList } from "@/components/library/complementary-materials-list";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { VideoWatchPage } from "@/lib/home/catalog";
import { videoWatchHref } from "@/lib/home/navigation";
import {
  prioritizeCompletedMaterials,
  videoEndAction,
} from "@/lib/home/related-video-order";
import type { LibraryComplementaryMaterial } from "@/lib/library/contracts";

interface WatchViewer {
  name: string;
  rca: string;
}

function initialsFrom(value: string, fallback = "AO") {
  return (
    Array.from(value.trim().replace(/\s+/g, ""))
      .slice(0, 2)
      .join("")
      .toUpperCase() || fallback
  );
}

function userInitials(viewer: WatchViewer) {
  return initialsFrom(viewer.name || viewer.rca, "US");
}

const AUTOPLAY_PREFERENCE_KEY = "academy.video-autoplay";

function RelatedVideos({
  page,
  materials,
  autoPlay,
  onAutoPlayChange,
  onNavigate,
  selectedTab,
  onTabChange,
  materialsPrioritized,
  guest = false,
}: {
  page: VideoWatchPage;
  guest?: boolean;
  materials: LibraryComplementaryMaterial[];
  autoPlay: boolean;
  onAutoPlayChange: (checked: boolean) => void;
  onNavigate: (href: string) => void;
  selectedTab: string;
  onTabChange: (value: string) => void;
  materialsPrioritized: boolean;
}) {
  return (
    <aside
      className="watch-related flex min-w-0 flex-col gap-4"
      aria-label="Conteúdos relacionados"
    >
      <Tabs
        key={page.video.id}
        value={selectedTab}
        onValueChange={onTabChange}
        className="min-w-0 gap-5"
      >
        <TabsList
          variant="line"
          aria-label="Conteúdos relacionados"
          className="grid h-auto min-h-12 w-full grid-cols-2 border-b p-0"
        >
          <TabsTrigger
            value="videos"
            className="h-full px-2 py-2 whitespace-normal"
          >
            Vídeos relacionados
          </TabsTrigger>
          <TabsTrigger
            value="materials"
            className="h-full px-2 py-2 whitespace-normal"
          >
            Materiais complementares
          </TabsTrigger>
        </TabsList>
        <TabsContent value="videos" className="flex flex-col gap-4">
          {!guest && (
            <>
              <Field orientation="horizontal" className="justify-between">
                <FieldLabel htmlFor="video-autoplay">
                  Reprodução automática
                </FieldLabel>
                <Switch
                  id="video-autoplay"
                  aria-label="Reprodução automática"
                  checked={autoPlay}
                  onCheckedChange={onAutoPlayChange}
                />
              </Field>
              <Separator />
            </>
          )}
          {page.relatedVideos.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {page.relatedVideos.map((video) => (
                <li key={video.id}>
                  <Link
                    href={videoWatchHref(page.category, video)}
                    className="watch-related-card"
                    aria-label={`Abrir ${video.title}`}
                    onClick={(event) => {
                      event.preventDefault();
                      onNavigate(videoWatchHref(page.category, video));
                    }}
                  >
                    <RecentVideoCardContent
                      video={video}
                      sizes="(max-width: 1023px) 46vw, 168px"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty className="min-h-52 flex-none py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconVideo aria-hidden="true" stroke={1.6} />
                </EmptyMedia>
                <EmptyTitle>Sem relacionados</EmptyTitle>
                <EmptyDescription>
                  Outros vídeos desta categoria aparecerão aqui.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </TabsContent>
        <TabsContent value="materials" className="flex flex-col gap-4">
          {materialsPrioritized && (
            <Alert role="status">
              <AlertTitle>Vídeos da subcategoria concluídos</AlertTitle>
              <AlertDescription>
                Confira os materiais complementares antes de continuar.
              </AlertDescription>
            </Alert>
          )}
          <ComplementaryMaterialsList materials={materials} />
        </TabsContent>
      </Tabs>
    </aside>
  );
}

export function VideoWatchSkeleton() {
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="watch-page min-w-0 flex-1 p-4 outline-none sm:p-6 lg:p-8"
    >
      <div className="watch-layout">
        <div className="watch-primary">
          <section className="watch-main flex min-w-0 flex-col gap-5">
            <Skeleton className="aspect-video w-full rounded-xl" />
            <div className="flex flex-col gap-3">
              <Skeleton className="h-7 w-5/6" />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-full" />
                  <Skeleton className="h-5 w-36" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-11 w-32 rounded-lg" />
                  <Skeleton className="h-11 w-36 rounded-full" />
                </div>
              </div>
            </div>
            <Skeleton className="h-24 w-full rounded-xl" />
          </section>

          <section className="watch-comments flex min-w-0 flex-col gap-5">
            <div className="flex flex-col gap-4">
              <Skeleton className="h-6 w-36" />
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="watch-related flex min-w-0 flex-col gap-4">
          <Skeleton className="h-6 w-40" />
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex gap-3">
              <Skeleton className="aspect-video w-40 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          ))}
        </aside>
      </div>
    </main>
  );
}

export function VideoWatchContent({
  page,
  materials,
  viewer,
  resumePositionSeconds,
  videoCompleted = false,
  isStudioAdmin,
  autoPlay = false,
  guest = false,
}: {
  page: VideoWatchPage;
  materials: LibraryComplementaryMaterial[];
  viewer?: WatchViewer;
  guest?: boolean;
  resumePositionSeconds: number;
  videoCompleted?: boolean;
  isStudioAdmin: boolean;
  autoPlay?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [navigatingFromVideoId, setNavigatingFromVideoId] = useState<
    number | null
  >(null);
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(false);
  const [relatedPanel, setRelatedPanel] = useState<{
    videoId: number;
    tab: string;
    materialsPrioritized: boolean;
  } | null>(null);
  const currentPanel =
    relatedPanel?.videoId === page.video.id ? relatedPanel : null;
  const completedMaterials = prioritizeCompletedMaterials({
    videoCompleted,
    subcategoryComplete: page.subcategoryComplete,
    hasMaterials: materials.length > 0,
  });
  const categoryInitials = initialsFrom(page.category.label);
  const viewerInitials = viewer ? userInitials(viewer) : "";
  const nextVideo = page.nextVideo;
  const isNavigating = navigatingFromVideoId === page.video.id;

  useEffect(() => {
    if (guest) return;
    setAutoPlayEnabled(
      window.localStorage.getItem(AUTOPLAY_PREFERENCE_KEY) === "true",
    );
  }, [guest]);

  const setAutoPlayPreference = useCallback((checked: boolean) => {
    setAutoPlayEnabled(checked);
    window.localStorage.setItem(AUTOPLAY_PREFERENCE_KEY, String(checked));
  }, []);

  const navigateToVideo = useCallback(
    (href: string, shouldAutoPlay = false) => {
      if (isNavigating) return;
      const destination = shouldAutoPlay
        ? `${href}${href.includes("?") ? "&" : "?"}autoplay=1`
        : href;
      setNavigatingFromVideoId(page.video.id);
      startTransition(() => router.push(destination));
    },
    [isNavigating, page.video.id, router],
  );

  if (isNavigating || isPending) return <VideoWatchSkeleton />;

  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="watch-page min-w-0 flex-1 p-4 outline-none sm:p-6 lg:p-8"
    >
      <div className="watch-layout">
        <div className="watch-primary">
          <section className="watch-main flex min-w-0 flex-col gap-5">
            <VideoProgressPlayer
              guest={guest}
              videoId={page.video.id}
              vimeoId={page.video.vimeoId!}
              title={page.video.title}
              resumePositionSeconds={resumePositionSeconds}
              isStudioAdmin={isStudioAdmin}
              autoPlay={autoPlay}
              onEnded={() => {
                const action = videoEndAction({
                  subcategoryComplete: page.subcategoryComplete,
                  hasMaterials: materials.length > 0,
                  autoPlay: autoPlayEnabled,
                  hasNextVideo: !!nextVideo,
                });
                if (action === "materials") {
                  setRelatedPanel({
                    videoId: page.video.id,
                    tab: "materials",
                    materialsPrioritized: true,
                  });
                } else if (action === "next-video" && nextVideo) {
                  navigateToVideo(
                    videoWatchHref(page.category, nextVideo),
                    true,
                  );
                }
              }}
            />

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <h1 className="text-xl leading-snug font-semibold tracking-tight sm:text-2xl">
                  {page.video.title}
                </h1>
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-4">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar size="lg" aria-hidden="true">
                        <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                          {categoryInitials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-col">
                        <p className="truncate text-sm leading-5 font-semibold uppercase">
                          {page.category.label}
                        </p>
                        {page.subcategories.length > 0 ? (
                          <p className="text-sm leading-5 wrap-break-word text-muted-foreground">
                            {page.subcategories
                              .map((subcategory) => subcategory.label)
                              .join(" - ")}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {isStudioAdmin ? (
                      <div
                        className="flex flex-wrap items-center gap-2"
                        role="group"
                        aria-label="Gerenciar vídeo"
                      >
                        <Button
                          variant="secondary"
                          size="lg"
                          className="h-10 rounded-full px-4"
                          nativeButton={false}
                          render={
                            <Link
                              href={`/studio/conteudo/${page.video.publicId}?aba=analises`}
                            />
                          }
                        >
                          <IconChartBar
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                          Análises
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          className="h-10 rounded-full px-4"
                          nativeButton={false}
                          render={
                            <Link
                              href={`/studio/conteudo/${page.video.publicId}`}
                            />
                          }
                        >
                          <IconPencil
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                          Editar vídeo
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  {!guest && (
                    <div
                      className="flex flex-wrap items-center gap-2"
                      role="group"
                      aria-label="Ações do vídeo"
                    >
                      <VideoReactions
                        key={page.video.id}
                        videoId={page.video.id}
                        initialLikesCount={page.likesCount}
                        initialReaction={page.viewerReaction}
                      />
                      <VideoShareDialog
                        href={videoWatchHref(page.category, page.video)}
                        title={page.video.title}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <section className="watch-description">
              <p className="watch-description-meta">
                {page.video.viewsLabel} · {page.video.publishedLabel}
              </p>
              {page.video.description ? <p>{page.video.description}</p> : null}
            </section>
          </section>

          {!guest && (
            <VideoComments
              videoId={page.video.id}
              viewerInitials={viewerInitials}
              isStudioAdmin={isStudioAdmin}
              initialComments={page.comments}
              initialNextCursor={page.commentsNextCursor}
            />
          )}
        </div>

        <RelatedVideos
          guest={guest}
          page={page}
          materials={materials}
          autoPlay={autoPlayEnabled}
          onAutoPlayChange={setAutoPlayPreference}
          onNavigate={navigateToVideo}
          selectedTab={
            currentPanel?.tab ?? (completedMaterials ? "materials" : "videos")
          }
          materialsPrioritized={
            currentPanel?.materialsPrioritized ?? completedMaterials
          }
          onTabChange={(tab) =>
            setRelatedPanel({
              videoId: page.video.id,
              tab,
              materialsPrioritized:
                currentPanel?.materialsPrioritized ?? completedMaterials,
            })
          }
        />
      </div>
    </main>
  );
}
