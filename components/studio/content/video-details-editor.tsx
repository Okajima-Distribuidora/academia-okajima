"use client";

import {
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconDotsVertical,
  IconDownload,
  IconEye,
  IconMessageCircle,
  IconPhoto,
  IconPin,
  IconThumbUp,
  IconTrash,
  IconVideo,
} from "@tabler/icons-react";
import { ConfigProvider as AntConfigProvider, Input as AntInput } from "antd";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { VideoEditorSidebarState } from "@/components/studio/content/video-editor-sidebar-state";
import { VideoThumbnailDialog } from "@/components/studio/content/video-thumbnail-dialog";
import { VideoWarningIcons } from "@/components/studio/content/video-warning-icons";
import { StudioAnalyticsPanel } from "@/components/studio/dashboard/studio-analytics-panel";
import { OverviewMetricChart } from "@/components/studio/dashboard/studio-dashboard";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import type { StudioVideoEditorSection } from "@/components/studio/layout/studio-sidebar-context";
import { useStudioSidebarState } from "@/components/studio/layout/studio-sidebar-context";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { Toggle } from "@/components/ui/toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useInvalidateStudioContent } from "@/hooks/queries/use-studio-content";
import {
  thumbnailActionHref,
  useDeleteThumbnail,
  useSetPrimaryThumbnail,
} from "@/hooks/queries/use-upload-video-thumbnail";
import type { StudioCategory } from "@/lib/studio/categories/types";
import type { StudioVideoDetails } from "@/lib/studio/content";
import { THUMBNAIL_MAX_COUNT } from "@/lib/studio/content/thumbnail-upload";
import { VideoCategoriesEditor } from "./video-categories-editor";
import { VideoPrivacyField } from "./video-privacy-field";

type UpdateVideoAction = (
  formData: FormData,
) => Promise<{ ok: boolean; message?: string }>;

const studioNumberFormatter = new Intl.NumberFormat("pt-BR");
const { TextArea: AntTextArea } = AntInput;

function formatStudioNumber(value: number) {
  return studioNumberFormatter.format(Math.max(0, value));
}

export function VideoDetailsEditor({
  video,
  initialSection,
  updateVideoAction,
  deleteVideoAction,
  updatePrivacyAction,
  syncThumbnailAction,
  availableCategories,
  saveCategoriesAction,
  publicAccessControl,
}: {
  video: StudioVideoDetails;
  publicAccessControl?: React.ReactNode;
  availableCategories: StudioCategory[];
  saveCategoriesAction: (
    ids: number[],
  ) => Promise<{ ok: boolean; message?: string }>;
  initialSection: StudioVideoEditorSection;
  updateVideoAction: UpdateVideoAction;
  syncThumbnailAction: () => Promise<boolean>;
  deleteVideoAction: () => Promise<{ ok: boolean; message?: string }>;
  updatePrivacyAction: (
    privacy: number,
    confirmFeatured: boolean,
    removeFeatured: boolean,
  ) => Promise<{ ok: boolean; message?: string }>;
}) {
  const router = useRouter();
  const primaryThumbnailUri = video.thumbnails.find(
    (thumbnail) => thumbnail.active,
  )?.uri;
  const primaryThumbnail = useSetPrimaryThumbnail(video.publicId);
  const deleteThumbnail = useDeleteThumbnail(video.publicId);
  const [thumbnailToDelete, setThumbnailToDelete] = useState<string | null>(
    null,
  );
  const [refreshingThumbnails, startThumbnailRefresh] = useTransition();
  const selectingThumbnail =
    primaryThumbnail.isPending ||
    deleteThumbnail.isPending ||
    refreshingThumbnails;
  const invalidateContent = useInvalidateStudioContent();
  const syncedThumbnail = useRef<string | null>(null);
  useEffect(() => {
    if (
      !video.thumbnailCacheStale ||
      !video.thumbnailUrl ||
      syncedThumbnail.current === video.thumbnailUrl
    )
      return;
    syncedThumbnail.current = video.thumbnailUrl;
    void syncThumbnailAction()
      .then((changed) => {
        if (changed) return invalidateContent();
      })
      .catch(() => {
        syncedThumbnail.current = null;
      });
  }, [
    video.thumbnailCacheStale,
    video.thumbnailUrl,
    syncThumbnailAction,
    invalidateContent,
  ]);
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dirty = title !== video.title || description !== video.description;
  function discard() {
    setTitle(video.title);
    setDescription(video.description);
  }
  return (
    <div className="flex min-h-full min-w-0 flex-1 bg-background">
      <VideoEditorSidebarState
        title={video.title}
        duration={video.duration}
        vimeoId={video.vimeoId}
        thumbnailUrl={video.thumbnailUrl}
      />
      {initialSection === "categories" ? (
        <VideoCategoriesEditor
          title={video.title}
          categories={availableCategories}
          selectedIds={video.categories.map((item) => item.id)}
          saveAction={saveCategoriesAction}
        />
      ) : initialSection === "analytics" ? (
        <VideoAnalyticsSection video={video} />
      ) : initialSection === "comments" ? (
        <VideoCommentsSection video={video} />
      ) : (
        <form
          action={async (formData) => {
            if (saving || deleting || !dirty) return;
            setSaving(true);
            try {
              const result = await updateVideoAction(formData);
              if (!result.ok)
                toast.add({
                  title: result.message ?? "Não foi possível salvar o vídeo.",
                  type: "error",
                });
              else {
                await invalidateContent();
                toast.add({ title: "Alterações salvas.", type: "success" });
              }
            } catch {
              toast.add({
                title: "Não foi possível salvar o vídeo. Tente novamente.",
                type: "error",
              });
            } finally {
              setSaving(false);
            }
          }}
          className="flex min-w-0 flex-1 flex-col"
        >
          <header className="sticky top-15 z-10 flex min-h-24 flex-wrap items-start justify-between gap-4 border-b bg-background px-5 pt-5 pb-4 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon-sm"
                className="lg:hidden"
                nativeButton={false}
                render={<Link href="/studio/conteudo" />}
                aria-label="Voltar para conteúdo"
              >
                <IconArrowLeft aria-hidden="true" />
              </Button>
              <StudioPageHeader
                title="Detalhes do vídeo"
                description={`Editando: ${video.title}`}
              />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={!dirty || saving || deleting}
                onClick={discard}
              >
                Descartar alterações
              </Button>
              <Button
                type="submit"
                variant={dirty ? "default" : "secondary"}
                disabled={!dirty || saving || deleting}
              >
                {saving && <Spinner data-icon="inline-start" />}
                {saving ? "Salvando..." : "Salvar"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={saving || deleting}
                      aria-label="Mais opções do vídeo"
                    />
                  }
                >
                  <IconDotsVertical />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-40">
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={!video.vimeoId}
                      render={
                        <a
                          href={`/api/studio/content/${video.publicId}/download`}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <IconDownload /> Download
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <IconTrash /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <div className="grid min-w-0 flex-1 gap-8 px-5 py-5 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-10 lg:py-10">
            <section className="min-w-0">
              <FieldGroup className="gap-6">
                <Field>
                  <FieldLabel htmlFor="video-title">
                    Título (obrigatório)
                  </FieldLabel>
                  <Input
                    id="video-title"
                    name="title"
                    maxLength={100}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    disabled={saving || deleting}
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="video-description">Descrição</FieldLabel>
                  <AntConfigProvider
                    theme={{
                      token: {
                        colorBgContainer: "var(--background)",
                        colorBorder: "var(--input)",
                        colorPrimary: "var(--primary)",
                        colorText: "var(--foreground)",
                        colorTextPlaceholder: "var(--muted-foreground)",
                      },
                      components: {
                        Input: {
                          activeBg: "var(--background)",
                          activeBorderColor: "var(--primary)",
                          activeShadow:
                            "0 0 0 3px color-mix(in srgb, var(--primary) 40%, transparent)",
                          hoverBg: "var(--background)",
                          hoverBorderColor: "var(--primary)",
                        },
                      },
                    }}
                  >
                    <AntTextArea
                      id="video-description"
                      name="description"
                      maxLength={5000}
                      showCount
                      autoSize={{ minRows: 6, maxRows: 12 }}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      disabled={saving || deleting}
                      placeholder="Adicione uma descrição sobre o vídeo."
                      className="upload-description-textarea"
                    />
                  </AntConfigProvider>
                </Field>

                <section className="flex flex-col gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Miniatura</h2>
                    <p className="text-sm text-muted-foreground">
                      Escolha uma miniatura para seu video
                    </p>
                  </div>
                  <div className="flex flex-wrap items-end gap-3">
                    {video.thumbnails.length > 0 ? (
                      video.thumbnails.map((thumbnail, index) => (
                        <div
                          key={thumbnail.uri}
                          className="relative w-64 max-w-full shrink-0"
                        >
                          <div className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-md border bg-muted">
                            {thumbnail.thumbnailUrl ? (
                              <Image
                                src={thumbnail.thumbnailUrl}
                                alt={
                                  thumbnail.active
                                    ? "Miniatura principal"
                                    : `Miniatura ${index + 1}`
                                }
                                fill
                                sizes="16rem"
                                className="object-cover"
                              />
                            ) : (
                              <IconPhoto aria-hidden="true" stroke={1.7} />
                            )}
                            <div className="absolute top-1 right-1">
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="icon-sm"
                                      aria-label={`Opções da miniatura ${index + 1}`}
                                    />
                                  }
                                >
                                  <IconDotsVertical />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuGroup>
                                    <DropdownMenuItem
                                      disabled={!thumbnail.thumbnailUrl}
                                      render={
                                        <a
                                          href={thumbnailActionHref(
                                            video.publicId,
                                            thumbnail.uri,
                                          )}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                        />
                                      }
                                    >
                                      <IconDownload /> Baixar
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      variant="destructive"
                                      disabled={
                                        thumbnail.active ||
                                        selectingThumbnail ||
                                        saving ||
                                        deleting
                                      }
                                      onClick={() =>
                                        setThumbnailToDelete(thumbnail.uri)
                                      }
                                    >
                                      <IconTrash /> Excluir
                                    </DropdownMenuItem>
                                  </DropdownMenuGroup>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                          <div className="absolute bottom-2 left-2 rounded-md bg-background">
                            <Toggle
                              variant="outline"
                              size="sm"
                              className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90"
                              pressed={thumbnail.active}
                              disabled={
                                saving || deleting || selectingThumbnail
                              }
                              aria-label={`Definir miniatura ${index + 1} como principal`}
                              onPressedChange={(pressed) => {
                                if (!pressed || selectingThumbnail) return;
                                void primaryThumbnail
                                  .mutateAsync(thumbnail.uri)
                                  .then(() => {
                                    startThumbnailRefresh(() =>
                                      router.refresh(),
                                    );
                                    toast.add({
                                      title: "Miniatura principal atualizada.",
                                      type: "success",
                                    });
                                  })
                                  .catch(() =>
                                    toast.add({
                                      title:
                                        "Não foi possível definir a miniatura principal.",
                                      type: "error",
                                    }),
                                  );
                              }}
                            >
                              {primaryThumbnail.isPending &&
                              primaryThumbnail.variables === thumbnail.uri ? (
                                <Spinner />
                              ) : (
                                <IconCheck />
                              )}
                              {thumbnail.active
                                ? "Principal"
                                : "Definir principal"}
                            </Toggle>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="relative grid aspect-video w-64 max-w-full shrink-0 place-items-center overflow-hidden rounded-md border bg-muted">
                        {video.thumbnailUrl ? (
                          <Image
                            src={video.thumbnailUrl}
                            alt=""
                            fill
                            sizes="16rem"
                            loading="eager"
                            className="object-cover"
                          />
                        ) : (
                          <IconPhoto aria-hidden="true" stroke={1.7} />
                        )}
                      </div>
                    )}
                    {video.thumbnails.length < THUMBNAIL_MAX_COUNT && (
                      <VideoThumbnailDialog
                        publicId={video.publicId}
                        disabled={
                          !video.vimeoId ||
                          saving ||
                          deleting ||
                          selectingThumbnail
                        }
                      />
                    )}
                  </div>
                </section>
              </FieldGroup>
            </section>

            <aside className="flex min-w-0 flex-col gap-5">
              <section className="overflow-hidden rounded-lg border bg-card">
                <div className="relative grid aspect-video place-items-center bg-muted">
                  {video.vimeoId ? (
                    <iframe
                      key={`${video.vimeoId}:${primaryThumbnailUri ?? ""}:${video.thumbnailUrl ?? ""}`}
                      src={`https://player.vimeo.com/video/${video.vimeoId}?title=0&byline=0&portrait=0`}
                      title={video.title}
                      className="size-full"
                      allow="fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  ) : video.thumbnailUrl ? (
                    <Image
                      src={video.thumbnailUrl}
                      alt=""
                      fill
                      loading="eager"
                      sizes="22rem"
                      className="object-cover"
                    />
                  ) : (
                    <IconVideo aria-hidden="true" stroke={1.7} />
                  )}
                </div>
                <div className="flex flex-col gap-4 p-4">
                  <InfoBlock
                    label="Link do vídeo"
                    value={
                      video.watchHref ?? "Indisponível sem categoria ou vídeo"
                    }
                    href={video.watchHref ?? undefined}
                  />
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <InfoMetric
                      icon={IconEye}
                      label="Views"
                      value={formatStudioNumber(video.views)}
                    />
                    <InfoMetric
                      icon={IconMessageCircle}
                      label="Comentários"
                      value={formatStudioNumber(video.comments)}
                    />
                    <InfoMetric
                      icon={IconThumbUp}
                      label="Likes"
                      value={formatStudioNumber(video.likes)}
                    />
                  </div>
                </div>
              </section>

              <VideoPrivacyField
                requiresCategory={video.requiresCategory}
                disabled={saving || deleting}
                key={video.publicId}
                privacy={video.privacy}
                featured={video.featured}
                title={video.title}
                savePrivacyAction={updatePrivacyAction}
              />
              {publicAccessControl}

              <section className="rounded-lg border p-4">
                <p className="text-sm font-semibold text-muted-foreground">
                  Avisos
                </p>
                <div className="mt-3">
                  <VideoWarningIcons warnings={video.warnings} />
                </div>
              </section>
            </aside>
          </div>
        </form>
      )}
      <Dialog
        open={thumbnailToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleteThumbnail.isPending) setThumbnailToDelete(null);
        }}
      >
        <DialogContent showCloseButton={!deleteThumbnail.isPending}>
          <DialogHeader>
            <DialogTitle>Excluir miniatura?</DialogTitle>
            <DialogDescription>
              Esta imagem será removida do Vimeo. Essa ação não pode ser
              desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleteThumbnail.isPending}
              onClick={() => setThumbnailToDelete(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteThumbnail.isPending}
              onClick={() => {
                if (!thumbnailToDelete || deleteThumbnail.isPending) return;
                void deleteThumbnail
                  .mutateAsync(thumbnailToDelete)
                  .then(() => {
                    setThumbnailToDelete(null);
                    startThumbnailRefresh(() => router.refresh());
                    toast.add({
                      title: "Miniatura excluída.",
                      type: "success",
                    });
                  })
                  .catch((error) =>
                    toast.add({
                      title:
                        error instanceof Error
                          ? error.message
                          : "Não foi possível excluir a miniatura.",
                      type: "error",
                    }),
                  );
              }}
            >
              {deleteThumbnail.isPending ? <Spinner /> : <IconTrash />}
              Excluir miniatura
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={confirmDelete}
        onOpenChange={(open) => {
          if (!deleting) setConfirmDelete(open);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Excluir vídeo?</DialogTitle>
            <DialogDescription>
              Você está prestes a excluir o vídeo. Tem certeza que deseja
              excluir o vídeo “{video.title}” da Academia?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
            >
              Manter vídeo
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  const result = await deleteVideoAction();
                  if (!result.ok) throw new Error(result.message);
                  await invalidateContent();
                  router.replace("/studio/conteudo");
                  router.refresh();
                } catch {
                  toast.add({
                    title: "Não foi possível excluir o vídeo. Tente novamente.",
                    type: "error",
                  });
                  setDeleting(false);
                }
              }}
            >
              {deleting && <Spinner data-icon="inline-start" />}
              {deleting ? "Excluindo..." : "Excluir vídeo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VideoCommentsSection({ video }: { video: StudioVideoDetails }) {
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-15 z-10 flex min-h-24 items-start gap-4 border-b bg-background px-5 pt-5 pb-4 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        <Button
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          nativeButton={false}
          render={<Link href="/studio/conteudo" />}
          aria-label="Voltar para conteúdo"
        >
          <IconArrowLeft aria-hidden="true" />
        </Button>
        <StudioPageHeader
          title="Comentários"
          description={`${formatStudioNumber(video.comments)} ${video.comments === 1 ? "comentário" : "comentários"} em ${video.title}`}
        />
      </header>

      <section className="flex w-full max-w-4xl flex-col gap-5 px-5 py-5 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
        {video.commentsList.length > 0 ? (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y" aria-label="Comentários">
              {video.commentsList.map((comment) => (
                <li key={comment.id} className="flex gap-4 py-5 first:pt-0">
                  <Avatar>
                    <AvatarFallback>{comment.authorInitials}</AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{comment.authorName}</p>
                      <span className="text-xs text-muted-foreground">
                        {comment.publishedLabel}
                      </span>
                      {comment.isPinned ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                          <IconPin className="size-3" aria-hidden="true" />
                          Fixado
                        </span>
                      ) : null}
                      {comment.isHidden ? (
                        <Badge variant="secondary">Oculto</Badge>
                      ) : null}
                    </div>
                    <p className="text-sm leading-6 whitespace-pre-wrap">
                      {comment.text}
                    </p>
                    <Badge variant="secondary" className="self-start">
                      {comment.likesLabel}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
            <VideoCommentsPagination video={video} />
          </div>
        ) : (
          <Empty className="min-h-80">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconMessageCircle aria-hidden="true" stroke={1.7} />
              </EmptyMedia>
              <EmptyTitle>Nenhum comentário</EmptyTitle>
              <EmptyDescription>
                Os comentários publicados neste vídeo aparecerão aqui.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </section>
    </main>
  );
}

function VideoCommentsPagination({ video }: { video: StudioVideoDetails }) {
  const { navigateEditor } = useStudioSidebarState();
  const {
    commentsPage: page,
    commentsTotalPages: totalPages,
    commentsPageSize: pageSize,
  } = video;
  const href = (value: number) =>
    `/studio/conteudo/${video.publicId}?aba=comentarios&pagina=${value}`;
  const pages = Array.from(new Set([1, page - 1, page, page + 1, totalPages]))
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
      <span>
        {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, video.comments)}{" "}
        de {formatStudioNumber(video.comments)}
      </span>
      <Pagination className="mx-0 w-auto" aria-label="Paginação de comentários">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={href(Math.max(1, page - 1))}
              aria-disabled={page === 1}
              tabIndex={page === 1 ? -1 : undefined}
              className={
                page === 1 ? "pointer-events-none opacity-50" : undefined
              }
              onNavigate={(event) => {
                event.preventDefault();
                if (page > 1) navigateEditor(href(page - 1));
              }}
            />
          </PaginationItem>
          {pages.flatMap((value, index) => [
            ...(index > 0 && value - pages[index - 1] > 1
              ? [
                  <PaginationItem key={`gap-${value}`}>
                    <PaginationEllipsis />
                  </PaginationItem>,
                ]
              : []),
            <PaginationItem key={value}>
              <PaginationLink
                href={href(value)}
                isActive={value === page}
                aria-label={`Página ${value}`}
                onNavigate={(event) => {
                  event.preventDefault();
                  if (value !== page) navigateEditor(href(value));
                }}
              >
                {value}
              </PaginationLink>
            </PaginationItem>,
          ])}
          <PaginationItem>
            <PaginationNext
              href={href(Math.min(totalPages, page + 1))}
              aria-disabled={page === totalPages}
              tabIndex={page === totalPages ? -1 : undefined}
              className={
                page === totalPages
                  ? "pointer-events-none opacity-50"
                  : undefined
              }
              onNavigate={(event) => {
                event.preventDefault();
                if (page < totalPages) navigateEditor(href(page + 1));
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </footer>
  );
}

function VideoAnalyticsSection({ video }: { video: StudioVideoDetails }) {
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="border-b px-5 py-5 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        <StudioPageHeader title="Análises" description={video.title} />
      </header>
      <section className="p-5 sm:p-8 lg:p-10">
        <StudioAnalyticsPanel video={video.publicId}>
          {(summary, period) => (
            <OverviewMetricChart
              videoOnly
              stats={{ summary }}
              period={period}
            />
          )}
        </StudioAnalyticsPanel>
      </section>
    </main>
  );
}

function InfoBlock({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );
  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="mt-1 flex min-w-0 items-center gap-2">
        {href ? (
          <Link
            href={href}
            className="min-w-0 text-sm font-medium break-all hover:text-info hover:underline"
            title={value}
          >
            {value}
          </Link>
        ) : (
          <p className="truncate text-sm font-medium">{value}</p>
        )}
        {href ? (
          <Tooltip open={copied || tooltipOpen} onOpenChange={setTooltipOpen}>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant={copied ? "success" : "ghost"}
                  size="icon-sm"
                  className="shrink-0"
                  aria-label="Copiar link do vídeo"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        new URL(href, window.location.origin).href,
                      );
                      setCopied(true);
                      if (copiedTimer.current)
                        clearTimeout(copiedTimer.current);
                      copiedTimer.current = setTimeout(() => {
                        setCopied(false);
                        setTooltipOpen(false);
                      }, 3000);
                    } catch {
                      toast.add({
                        title: "Não foi possível copiar o link.",
                        type: "error",
                      });
                    }
                  }}
                />
              }
            >
              {copied ? (
                <IconCheck aria-hidden="true" />
              ) : (
                <IconCopy aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>
              {copied ? "Copiado!" : "Copiar link do vídeo"}
            </TooltipContent>
            <span role="status" className="sr-only">
              {copied ? "Copiado!" : ""}
            </span>
          </Tooltip>
        ) : null}
      </div>
    </div>
  );
}

function InfoMetric({
  icon: Icon,
  value,
}: {
  icon: typeof IconEye;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md bg-muted/60 px-2 py-2">
      <Icon
        aria-hidden="true"
        stroke={1.7}
        className="shrink-0 text-muted-foreground"
      />
      <p className="truncate font-semibold">{value}</p>
    </div>
  );
}
