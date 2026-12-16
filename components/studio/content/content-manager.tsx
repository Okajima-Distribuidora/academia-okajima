"use client";

import {
  IconAlertTriangle,
  IconCancel,
  IconChartBar,
  IconClock,
  IconDotsVertical,
  IconLock,
  IconMessageCircle,
  IconPencil,
  IconPlayerPlay,
  IconRefresh,
  IconShare3,
  IconTrash,
  IconUpload,
  IconVideo,
  IconVideoOff,
  IconWorld,
} from "@tabler/icons-react";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { VideoWarningIcons } from "@/components/studio/content/video-warning-icons";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { StudioPagination } from "@/components/studio/layout/studio-pagination";
import {
  StudioVideoUploadButton,
  useVideoUploadState,
} from "@/components/studio/uploads/video-upload-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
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
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import {
  useCancelStudioUpload,
  useDeleteStudioVideo,
  useStudioContent,
  useUpdateStudioVisibility,
} from "@/hooks/queries/use-studio-content";
import type { StudioCategory } from "@/lib/studio/categories/types";
import type {
  StudioContentItem,
  StudioContentPage,
  StudioContentType,
  StudioVideoPrivacy,
} from "@/lib/studio/content/contracts";
import {
  contentSearchParams,
  getContentPageHref,
  parseContentFilters,
  type StudioContentFilters,
} from "@/lib/studio/content/filters";
import {
  getUploadProgressLabel,
  isInterruptedUpload,
  isTransientUploadStatus,
  mergeActiveUpload,
} from "@/lib/studio/content/upload-view";
import { cn } from "@/lib/utils";
import { ContentFilters } from "./content-filters";
import { FeaturedPrivacyDialog } from "./featured-privacy-dialog";

const tabs = [
  { value: "videos", label: "Vídeos" },
  { value: "shorts", label: "Shorts" },
] as const;

export function ContentManager({
  activeType,
  content,
  filters,
  categories,
}: {
  activeType: StudioContentType;
  content: StudioContentPage;
  filters: StudioContentFilters;
  categories: StudioCategory[];
}) {
  const { activeUpload } = useVideoUploadState();
  const router = useRouter();
  const [filterPending, startFilterTransition] = useTransition();
  const [filterAction, setFilterAction] = useState<"apply" | "clear">("apply");
  function applyFilters(next: StudioContentFilters, action: "apply" | "clear") {
    setFilterAction(action);
    const normalized = parseContentFilters(
      contentSearchParams(activeType, 1, next),
    );
    startFilterTransition(() => {
      router.push(getContentPageHref(activeType, 1, normalized), {
        scroll: false,
      });
    });
  }
  const { data } = useStudioContent({
    type: activeType,
    page: content.page,
    initialData: content,
    activeUpload,
    filters,
  });

  const items = data.items.map((item) =>
    content.page === 1 &&
    activeType === "videos" &&
    activeUpload?.databaseVideoId === item.id
      ? mergeActiveUpload(item, activeUpload)
      : item,
  );

  return (
    <>
      <header className="flex flex-col gap-5">
        <StudioPageHeader
          title="Conteúdo do canal"
          description="Gerencie os vídeos e shorts publicados na Academia Okajima."
          actions={<StudioVideoUploadButton />}
        />
        <Tabs value={activeType} className="-mx-1">
          <TabsList variant="line" className="h-9">
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                nativeButton={false}
                render={
                  <Link href={getContentPageHref(tab.value, 1, filters)} />
                }
                className="px-1.5"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </header>

      <ContentFilters
        type={activeType}
        key={JSON.stringify([activeType, filters])}
        filters={filters}
        categories={categories}
        pendingAction={filterPending ? filterAction : null}
        onApply={applyFilters}
      />

      <div
        aria-busy={filterPending}
        className="flex min-w-0 shrink-0 flex-col overflow-hidden rounded-lg border bg-card"
      >
        {filterPending ? (
          <div role="status" aria-label="Carregando vídeos">
            <span className="sr-only">Carregando vídeos...</span>
            <div aria-hidden="true" className="divide-y">
              <div className="flex h-10 items-center gap-6 px-5">
                <Skeleton className="size-4" />
                <Skeleton className="h-4 w-24" />
              </div>
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="flex h-24 items-center gap-4 px-5">
                  <Skeleton className="size-4 shrink-0" />
                  <Skeleton className="h-16 w-28 shrink-0" />
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <Skeleton className="h-4 w-3/4 max-w-72" />
                    <Skeleton className="h-3 w-1/2 max-w-48" />
                  </div>
                  <Skeleton className="hidden h-4 w-24 md:block" />
                  <Skeleton className="hidden h-4 w-32 lg:block" />
                </div>
              ))}
            </div>
          </div>
        ) : items.length > 0 ? (
          <>
            <ContentTable items={items} />
            <ContentPagination
              activeType={activeType}
              content={data}
              filters={filters}
            />
          </>
        ) : (
          <Empty className="min-h-96 border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconVideo aria-hidden="true" stroke={1.7} />
              </EmptyMedia>
              <EmptyTitle>
                Nenhum {activeType === "shorts" ? "short" : "vídeo"} encontrado
              </EmptyTitle>
              <EmptyDescription>
                Quando houver publicações deste tipo, elas aparecerão aqui para
                gestão.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
    </>
  );
}

function ContentPagination({
  activeType,
  content,
  filters,
}: {
  activeType: StudioContentType;
  content: StudioContentPage;
  filters: StudioContentFilters;
}) {
  return (
    <StudioPagination
      page={content.page}
      pageSize={content.pageSize}
      totalItems={content.totalItems}
      href={(page) => getContentPageHref(activeType, page, filters)}
    />
  );
}

function ContentTable({ items }: { items: StudioContentItem[] }) {
  const [sharingId, setSharingId] = useState<number | null>(null);

  async function shareVideo(item: StudioContentItem) {
    if (!item.watchHref || sharingId !== null) return;
    setSharingId(item.id);
    const url = new URL(item.watchHref, window.location.origin).toString();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: item.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.add({ title: "Link do vídeo copiado", type: "success" });
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.add({
          title: "Não foi possível compartilhar o vídeo",
          description: "Tente novamente.",
          type: "error",
        });
      }
    } finally {
      setSharingId(null);
    }
  }

  const { activeUpload, cancelUploadById, resumeUploadById, openDialog } =
    useVideoUploadState();
  const cancelUpload = useCancelStudioUpload();
  const deleteVideo = useDeleteStudioVideo();
  const updateVisibility = useUpdateStudioVisibility();
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const [pendingCancellation, setPendingCancellation] =
    useState<StudioContentItem | null>(null);
  const [pendingDeletion, setPendingDeletion] =
    useState<StudioContentItem | null>(null);
  const [pendingVisibility, setPendingVisibility] =
    useState<StudioContentItem | null>(null);
  const [selectedPrivacy, setSelectedPrivacy] =
    useState<StudioVideoPrivacy | null>(null);
  const [featuredPrivacyTarget, setFeaturedPrivacyTarget] =
    useState<StudioContentItem | null>(null);

  async function confirmFeaturedPrivacy(removeFeatured: boolean) {
    if (!featuredPrivacyTarget || updateVisibility.isPending) return;
    try {
      await updateVisibility.mutateAsync({
        item: featuredPrivacyTarget,
        privacy: 1,
        confirmFeatured: true,
        removeFeatured,
      });
      setFeaturedPrivacyTarget(null);
    } catch (error) {
      toast.add({
        title: "Não foi possível alterar a visibilidade",
        description:
          error instanceof Error ? error.message : "Tente novamente.",
        type: "error",
      });
    }
  }
  const [pendingResume, setPendingResume] = useState<StudioContentItem | null>(
    null,
  );
  const [resumingId, setResumingId] = useState<number | null>(null);
  const cancellingId = cancelUpload.isPending
    ? (cancelUpload.variables?.item.id ?? null)
    : null;
  const deletingId = deleteVideo.isPending
    ? (deleteVideo.variables?.item.id ?? null)
    : null;

  async function confirmCancellation() {
    if (!pendingCancellation?.vimeoId || cancellingId !== null) return;

    const item = pendingCancellation;
    const vimeoId = item.vimeoId as string;
    try {
      await cancelUpload.mutateAsync({
        item: { ...item, vimeoId },
        cancel: cancelUploadById,
      });
      setPendingCancellation(null);
    } catch {
      toast.add({
        title: "Não foi possível cancelar o envio",
        description: "O estado do vídeo será atualizado novamente.",
        type: "error",
      });
    }
  }

  async function confirmDeletion() {
    if (!pendingDeletion || deletingId !== null) return;

    try {
      await deleteVideo.mutateAsync({ item: pendingDeletion });
      setPendingDeletion(null);
      toast.add({
        title: "Vídeo excluído",
        description: "O vídeo foi removido da lista de conteúdo.",
        type: "success",
      });
    } catch {
      toast.add({
        title: "Não foi possível excluir o vídeo",
        description: "O vídeo permanece disponível na lista.",
        type: "error",
      });
    }
  }

  function requestResume(item: StudioContentItem) {
    setPendingResume(item);
    resumeInputRef.current?.click();
  }

  async function resumeSelectedUpload(file: File) {
    if (!pendingResume?.vimeoId || resumingId !== null) return;
    const vimeoVideoId = pendingResume.vimeoId;
    const item = pendingResume;
    setResumingId(item.id);

    try {
      await resumeUploadById(
        {
          databaseVideoId: item.id,
          vimeoVideoId,
          title: item.title,
          description:
            item.description === "Sem descrição" ? "" : item.description,
          fileSize: item.fileSize,
          subcategoryIds: item.subcategoryIds,
        },
        file,
      );
      toast.add({
        title: "Envio retomado",
        description:
          "O vídeo continuará do último trecho confirmado pelo Vimeo.",
        type: "success",
      });
      setPendingResume(null);
    } catch (error) {
      toast.add({
        title: "Não foi possível retomar o envio",
        description:
          error instanceof Error
            ? error.message
            : "Selecione novamente o arquivo original.",
        type: "error",
      });
    } finally {
      setResumingId(null);
    }
  }

  function openVisibilityDialog(item: StudioContentItem) {
    setPendingVisibility(item);
    setSelectedPrivacy(item.privacy);
  }

  async function saveVisibility() {
    if (
      !pendingVisibility ||
      selectedPrivacy === null ||
      selectedPrivacy === pendingVisibility.privacy ||
      updateVisibility.isPending
    ) {
      return;
    }

    try {
      await updateVisibility.mutateAsync({
        item: pendingVisibility,
        privacy: selectedPrivacy,
      });
      setPendingVisibility(null);
      setSelectedPrivacy(null);
    } catch {
      toast.add({
        title: "Não foi possível alterar a visibilidade",
        description: "A configuração anterior foi restaurada.",
        type: "error",
      });
    }
  }

  return (
    <>
      {featuredPrivacyTarget ? (
        <FeaturedPrivacyDialog
          title={featuredPrivacyTarget.title}
          pending={updateVisibility.isPending}
          onCancel={() => setFeaturedPrivacyTarget(null)}
          onConfirm={(remove) => void confirmFeaturedPrivacy(remove)}
        />
      ) : null}
      <input
        ref={resumeInputRef}
        type="file"
        accept="video/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const selectedFile = event.target.files?.[0];
          if (selectedFile) void resumeSelectedUpload(selectedFile);
          event.target.value = "";
        }}
      />
      <div className="min-w-0 overflow-x-auto">
        <Table className="min-w-6xl table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 px-4 sm:w-12 sm:px-5">
                <Checkbox
                  aria-label="Selecionar todos os vídeos"
                  nativeButton
                  render={<button type="button" />}
                />
              </TableHead>
              <TableHead className="w-[42%] min-w-0">Vídeo</TableHead>
              <TableHead className="w-64">Avisos</TableHead>
              <TableHead className="w-32">Visibilidade</TableHead>
              <TableHead className="w-36">Data</TableHead>
              <TableHead className="w-28 text-right">Visualizações</TableHead>
              <TableHead className="w-28 text-right">Comentários</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id} className="group/content-row h-21">
                <TableCell className="px-4 sm:px-5">
                  <Checkbox
                    aria-label={`Selecionar ${item.title}`}
                    nativeButton
                    render={<button type="button" />}
                  />
                </TableCell>
                <TableCell className="min-w-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cn(
                        "relative grid aspect-video w-28 shrink-0 place-items-center overflow-hidden rounded-md bg-muted",
                        isInterruptedUpload(item, activeUpload) &&
                          "bg-destructive/10 text-destructive",
                      )}
                    >
                      {isInterruptedUpload(item, activeUpload) ? (
                        <IconAlertTriangle aria-hidden="true" stroke={1.7} />
                      ) : item.uploadStatus === "cancelled" ? (
                        <IconVideoOff aria-hidden="true" stroke={1.7} />
                      ) : item.thumbnailUrl ? (
                        <Image
                          src={item.thumbnailUrl}
                          alt=""
                          fill
                          sizes="7rem"
                          loading="eager"
                          className="object-cover"
                        />
                      ) : (
                        <IconVideo aria-hidden="true" stroke={1.7} />
                      )}
                      {item.duration &&
                      item.uploadStatus !== "cancelled" &&
                      !isInterruptedUpload(item, activeUpload) ? (
                        <span className="absolute right-1 bottom-1 rounded-sm bg-foreground px-1 py-0.5 text-[0.6875rem] font-semibold leading-none text-background">
                          {item.duration}
                        </span>
                      ) : null}
                    </span>
                    <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-start gap-1 pt-0.5">
                      {isTransientUploadStatus(item.uploadStatus) ? (
                        <span className="line-clamp-1 text-sm font-semibold">
                          {item.title}
                        </span>
                      ) : (
                        <Link
                          href={`/studio/conteudo/${item.publicId}`}
                          className="line-clamp-1 text-sm font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                        >
                          {item.title}
                        </Link>
                      )}
                      <div className="h-7 min-w-0">
                        {item.uploadStatus === "uploading" ? (
                          <div
                            className={cn(
                              "flex h-7 min-w-0 items-center gap-2 text-xs text-muted-foreground",
                              isInterruptedUpload(item, activeUpload) &&
                                "text-destructive",
                            )}
                          >
                            {isInterruptedUpload(item, activeUpload) ? (
                              <IconAlertTriangle
                                aria-hidden="true"
                                className="size-4 shrink-0"
                              />
                            ) : (
                              <IconUpload
                                aria-hidden="true"
                                className="size-4 shrink-0"
                              />
                            )}
                            <span className="truncate">
                              {isInterruptedUpload(item, activeUpload)
                                ? "Envio interrompido"
                                : getUploadProgressLabel(item)}
                            </span>
                          </div>
                        ) : item.uploadStatus === "processing" ? (
                          <div className="flex h-7 items-center gap-2 text-xs text-muted-foreground">
                            <IconClock
                              aria-hidden="true"
                              className="size-4 shrink-0"
                            />
                            <span>Processando vídeo...</span>
                          </div>
                        ) : item.uploadStatus === "cancelled" ? (
                          <div className="hidden h-8 items-center gap-1 group-hover/content-row:flex group-focus-within/content-row:flex">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Excluir ${item.title}`}
                              title="Excluir vídeo"
                              disabled={deletingId !== null}
                              onClick={() => setPendingDeletion(item)}
                            >
                              <IconTrash aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <span className="block max-w-lg truncate text-xs leading-7 text-muted-foreground group-hover/content-row:hidden group-focus-within/content-row:hidden">
                            {item.description}
                          </span>
                        )}
                        {item.uploadStatus === "ready" ? (
                          <div className="hidden h-8 items-center gap-1 group-hover/content-row:flex group-focus-within/content-row:flex">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              nativeButton={false}
                              render={
                                <Link
                                  href={`/studio/conteudo/${item.publicId}`}
                                />
                              }
                              aria-label={`Editar ${item.title}`}
                              className="hover:border-primary/35 hover:bg-primary/10! hover:text-primary"
                            >
                              <IconPencil
                                aria-hidden="true"
                                className="size-4.5"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              nativeButton={false}
                              render={
                                <Link
                                  href={`/studio/conteudo/${item.publicId}?aba=analises`}
                                />
                              }
                              aria-label={`Ver análises de ${item.title}`}
                              className="hover:border-primary/35 hover:bg-primary/10! hover:text-primary"
                              title="Análises"
                            >
                              <IconChartBar
                                aria-hidden="true"
                                className="size-4.5"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              nativeButton={false}
                              render={
                                <Link
                                  href={`/studio/conteudo/${item.publicId}?aba=comentarios`}
                                />
                              }
                              aria-label={`Ver comentários de ${item.title}`}
                              className="hover:border-primary/35 hover:bg-primary/10! hover:text-primary"
                            >
                              <IconMessageCircle
                                aria-hidden="true"
                                className="size-4.5"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Abrir player de ${item.title}`}
                              className="hover:border-primary/35 hover:bg-primary/10! hover:text-primary"
                              nativeButton={!item.watchHref}
                              render={
                                item.watchHref ? (
                                  <Link href={item.watchHref} />
                                ) : undefined
                              }
                              disabled={!item.watchHref}
                              title={
                                item.watchHref
                                  ? "Assistir vídeo"
                                  : item.warnings.includes("missing-category")
                                    ? "Vincule uma subcategoria para habilitar a página de assistir"
                                    : "Vídeo indisponível na página de assistir"
                              }
                            >
                              <IconPlayerPlay
                                aria-hidden="true"
                                className="size-4.5"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Excluir ${item.title}`}
                              title="Excluir vídeo"
                              disabled={deletingId !== null}
                              onClick={() => setPendingDeletion(item)}
                              className="hover:border-primary/35 hover:bg-primary/10! hover:text-primary"
                            >
                              <IconTrash aria-hidden="true" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Mais ações para ${item.title}`}
                                    className="hover:border-primary/35 hover:bg-primary/10! hover:text-primary"
                                  />
                                }
                              >
                                <IconDotsVertical aria-hidden="true" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="start"
                                className="min-w-44"
                              >
                                <DropdownMenuGroup>
                                  <DropdownMenuItem
                                    disabled={
                                      !item.watchHref || sharingId !== null
                                    }
                                    onClick={() => void shareVideo(item)}
                                    title={
                                      !item.watchHref
                                        ? "O vídeo precisa ter uma página de assistir para ser compartilhado"
                                        : undefined
                                    }
                                  >
                                    <IconShare3 aria-hidden="true" />
                                    Compartilhar
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {isInterruptedUpload(item, activeUpload) ? (
                    <div className="flex max-w-64 flex-col gap-1">
                      <span className="text-xs font-medium text-destructive">
                        Envio interrompido
                      </span>
                      <span className="text-xs leading-snug text-muted-foreground">
                        Selecione novamente o arquivo original para continuar.
                      </span>
                    </div>
                  ) : isTransientUploadStatus(item.uploadStatus) ? (
                    <span className="block text-xs leading-snug">
                      As verificações começarão após o envio
                    </span>
                  ) : item.uploadStatus === "ready" ? (
                    <VideoWarningIcons warnings={item.warnings} />
                  ) : (
                    <span className="text-xs">-</span>
                  )}
                </TableCell>
                <TableCell>
                  {item.uploadStatus === "ready" ? (
                    <Popover
                      open={pendingVisibility?.id === item.id}
                      onOpenChange={(open) => {
                        if (open) {
                          openVisibilityDialog(item);
                        } else if (!updateVisibility.isPending) {
                          setPendingVisibility(null);
                          setSelectedPrivacy(null);
                        }
                      }}
                    >
                      <HoverCard>
                        <HoverCardTrigger
                          render={<span className="inline-flex" />}
                        >
                          <PopoverTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="lg"
                                className="max-w-full justify-start"
                                disabled={
                                  updateVisibility.isPending &&
                                  updateVisibility.variables?.item.id ===
                                    item.id
                                }
                              />
                            }
                            aria-label={`${item.visibilityLabel}. Alterar visibilidade de ${item.title}`}
                          >
                            {item.privacy === 0 ? (
                              <IconWorld
                                data-icon="inline-start"
                                aria-hidden="true"
                              />
                            ) : (
                              <IconLock
                                data-icon="inline-start"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate">
                              {item.requiresCategory
                                ? "Privado · sem categoria"
                                : item.visibilityLabel}
                            </span>
                          </PopoverTrigger>
                        </HoverCardTrigger>
                        <HoverCardContent
                          align="start"
                          side="top"
                          className="flex w-80 flex-col gap-2 p-3"
                        >
                          <p className="font-medium">
                            {item.privacy === 0
                              ? "Este vídeo está público"
                              : "Este vídeo está privado"}
                          </p>
                          <p className="text-muted-foreground">
                            {item.privacy === 0
                              ? "Os alunos com acesso à Academia podem encontrar e assistir a este vídeo."
                              : "Este vídeo não fica disponível no catálogo público da Academia."}
                          </p>
                        </HoverCardContent>
                      </HoverCard>
                      <PopoverContent
                        align="start"
                        side="bottom"
                        sideOffset={6}
                        className="w-96 gap-4 p-4"
                      >
                        <PopoverHeader>
                          <PopoverTitle>Visibilidade do vídeo</PopoverTitle>
                          <PopoverDescription>
                            Defina quem poderá encontrar e assistir a este
                            conteúdo.
                          </PopoverDescription>
                        </PopoverHeader>
                        <FieldSet className="rounded-lg border p-4">
                          <FieldLegend>Salvar ou publicar</FieldLegend>
                          {item.requiresCategory && (
                            <FieldDescription>
                              Sem categoria ativa, o vídeo fica privado
                              automaticamente. Vincule uma categoria para poder
                              publicá-lo.
                            </FieldDescription>
                          )}
                          <RadioGroup
                            value={String(selectedPrivacy ?? item.privacy)}
                            onValueChange={(value) => {
                              if (value === "1" && item.featured > 0) {
                                setFeaturedPrivacyTarget(item);
                                setPendingVisibility(null);
                                setSelectedPrivacy(null);
                              } else setSelectedPrivacy(value === "1" ? 1 : 0);
                            }}
                            className="gap-4"
                          >
                            <Field orientation="horizontal">
                              <RadioGroupItem
                                value="1"
                                id={`content-visibility-private-${item.id}`}
                              />
                              <FieldLabel
                                htmlFor={`content-visibility-private-${item.id}`}
                              >
                                Privado
                              </FieldLabel>
                            </Field>
                            <Field
                              orientation="horizontal"
                              data-disabled={item.requiresCategory || undefined}
                            >
                              <RadioGroupItem
                                value="0"
                                disabled={item.requiresCategory}
                                id={`content-visibility-public-${item.id}`}
                              />
                              <FieldLabel
                                htmlFor={`content-visibility-public-${item.id}`}
                              >
                                Público
                              </FieldLabel>
                            </Field>
                          </RadioGroup>
                        </FieldSet>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={updateVisibility.isPending}
                            onClick={() => {
                              setPendingVisibility(null);
                              setSelectedPrivacy(null);
                            }}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            disabled={
                              updateVisibility.isPending ||
                              selectedPrivacy === null ||
                              selectedPrivacy === pendingVisibility?.privacy
                            }
                            onClick={() => void saveVisibility()}
                          >
                            {updateVisibility.isPending
                              ? "Salvando..."
                              : "Salvar"}
                          </Button>
                        </div>
                      </PopoverContent>
                    </Popover>
                  ) : (
                    <div
                      className={cn(
                        "flex min-w-0 items-center gap-2",
                        item.uploadStatus === "cancelled" && "text-destructive",
                      )}
                    >
                      {item.uploadStatus === "cancelled" ? (
                        <IconCancel
                          aria-hidden="true"
                          className="size-4 shrink-0"
                          stroke={1.7}
                        />
                      ) : isTransientUploadStatus(item.uploadStatus) ? (
                        <IconClock
                          aria-hidden="true"
                          className="size-4 shrink-0"
                          stroke={1.7}
                        />
                      ) : (
                        <IconLock
                          aria-hidden="true"
                          className="size-4 shrink-0"
                          stroke={1.7}
                        />
                      )}
                      <span className="truncate font-medium">
                        {item.uploadStatus === "cancelled"
                          ? "Cancelado"
                          : item.visibilityLabel}
                      </span>
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <span className="whitespace-nowrap font-medium">
                      {item.dateLabel}
                    </span>
                    <span
                      className={cn(
                        "whitespace-nowrap text-xs text-muted-foreground",
                        isInterruptedUpload(item, activeUpload) &&
                          "text-destructive",
                      )}
                    >
                      {isInterruptedUpload(item, activeUpload)
                        ? "Interrompido"
                        : item.statusLabel}
                    </span>
                  </div>
                </TableCell>
                {item.uploadStatus === "cancelled" ? (
                  <TableCell colSpan={2} className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          deletingId !== null ||
                          (activeUpload !== null &&
                            [
                              "preparing",
                              "uploading",
                              "processing",
                              "cancelling",
                            ].includes(activeUpload.status))
                        }
                        onClick={openDialog}
                      >
                        <IconUpload
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        Enviar novamente
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={deletingId !== null}
                        onClick={() => setPendingDeletion(item)}
                      >
                        <IconTrash
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        {deletingId === item.id
                          ? "Excluindo..."
                          : "Excluir vídeo"}
                      </Button>
                    </div>
                  </TableCell>
                ) : item.uploadStatus === "uploading" && item.vimeoId ? (
                  <TableCell colSpan={2} className="text-right">
                    <div className="flex justify-end gap-2">
                      {isInterruptedUpload(item, activeUpload) ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={
                              resumingId !== null ||
                              cancellingId === item.id ||
                              deletingId === item.id
                            }
                            onClick={() => requestResume(item)}
                          >
                            <IconRefresh
                              data-icon="inline-start"
                              aria-hidden="true"
                            />
                            {resumingId === item.id
                              ? "Retomando..."
                              : "Retomar envio"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={
                              deletingId !== null || resumingId !== null
                            }
                            onClick={() => setPendingDeletion(item)}
                          >
                            <IconTrash
                              data-icon="inline-start"
                              aria-hidden="true"
                            />
                            {deletingId === item.id
                              ? "Excluindo..."
                              : "Excluir vídeo"}
                          </Button>
                        </>
                      ) : null}
                      {!isInterruptedUpload(item, activeUpload) ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={cancellingId === item.id}
                          onClick={() => setPendingCancellation(item)}
                        >
                          {cancellingId === item.id
                            ? "Cancelando..."
                            : "Cancelar envio"}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                ) : (
                  <>
                    <TableCell className="text-right">
                      {formatStudioNumber(item.views)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatStudioNumber(item.comments)}
                    </TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={pendingCancellation !== null}
        onOpenChange={(open) => {
          if (!open && cancellingId === null) setPendingCancellation(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Cancelar envio?</DialogTitle>
            <DialogDescription>
              O arquivo deixará de ser enviado e não poderá ser retomado. O
              registro continuará disponível no histórico como cancelado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" disabled={cancellingId !== null} />
              }
            >
              Continuar envio
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={cancellingId !== null}
              onClick={() => void confirmCancellation()}
            >
              {cancellingId !== null ? "Cancelando..." : "Cancelar envio"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingDeletion !== null}
        onOpenChange={(open) => {
          if (!open && deletingId === null) setPendingDeletion(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Excluir vídeo?</DialogTitle>
            <DialogDescription>
              Você está prestes a excluir o vídeo. Tem certeza que deseja
              excluir o vídeo “{pendingDeletion?.title}” da Academia?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" disabled={deletingId !== null} />
              }
            >
              Manter vídeo
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingId !== null}
              onClick={() => void confirmDeletion()}
            >
              {deletingId !== null ? "Excluindo..." : "Excluir vídeo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function formatStudioNumber(value: number) {
  return new Intl.NumberFormat("pt-BR").format(Math.max(0, value));
}
