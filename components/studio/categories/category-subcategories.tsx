"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  IconArrowsMove,
  IconGripVertical,
  IconTag,
  IconVideo,
} from "@tabler/icons-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { VideoCarousel } from "@/components/home/video-carousel";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useInvalidateStudioContent } from "@/hooks/queries/use-studio-content";
import type {
  StudioVideoSubcategoryMove,
  StudioVideoSubcategoryMoveResult,
} from "@/lib/studio/categories/move-contract";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import type { CategoryEditState } from "@/lib/studio/categories/types";
import type { listStudioCategoryVideos } from "@/lib/studio/categories/videos";
import { cn } from "@/lib/utils";
import { EditSubcategoryDialog } from "./edit-subcategory-dialog";

type Subcategories = Awaited<ReturnType<typeof listStudioCategoryVideos>>;
type Subcategory = Subcategories[number];
type CategoryVideo = Subcategory["videos"][number];
type MoveType = "videos" | "shorts";
type MoveRecord = {
  videoId: number;
  publicId: string;
  title: string;
  fromId: number;
  toId: number;
};

function moveKey(move: MoveRecord) {
  return `${move.videoId}:${move.fromId}:${move.toId}`;
}

function initialPreview(
  subcategories: Subcategories,
): Record<number, CategoryVideo[]> {
  return Object.fromEntries(
    subcategories.map((subcategory) => [
      subcategory.id,
      [...subcategory.videos],
    ]),
  );
}

export function CategorySubcategories({
  subcategories,
  categorySlug,
  editSubcategoryAction,
  moveVideoAction,
  moveType,
  onMoveTypeChange,
}: {
  subcategories: Subcategories;
  categorySlug: string;
  editSubcategoryAction: (formData: FormData) => Promise<CategoryEditState>;
  moveVideoAction: (
    move: StudioVideoSubcategoryMove,
  ) => Promise<StudioVideoSubcategoryMoveResult>;
  moveType: MoveType | null;
  onMoveTypeChange: (value: MoveType | null) => void;
}) {
  return (
    <Tabs defaultValue="videos" onValueChange={() => onMoveTypeChange(null)}>
      <TabsList variant="line" aria-label="Tipo de conteúdo da categoria">
        <TabsTrigger value="videos">Vídeos</TabsTrigger>
        <TabsTrigger value="shorts">Shorts</TabsTrigger>
      </TabsList>
      {(["videos", "shorts"] as const).map((type) => (
        <TabsContent key={type} value={type} className="pt-4">
          <SubcategoryList
            subcategories={subcategories.map((subcategory) => ({
              ...subcategory,
              videos: subcategory.videos.filter(
                (video) => video.isShort === (type === "shorts"),
              ),
            }))}
            categorySlug={categorySlug}
            type={type}
            editSubcategoryAction={editSubcategoryAction}
            moveVideoAction={moveVideoAction}
            moving={moveType === type}
            onMoveTypeChange={onMoveTypeChange}
          />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function SubcategoryList({
  subcategories,
  categorySlug,
  type,
  editSubcategoryAction,
  moveVideoAction,
  moving,
  onMoveTypeChange,
}: {
  subcategories: Subcategories;
  categorySlug: string;
  type: "videos" | "shorts";
  editSubcategoryAction: (formData: FormData) => Promise<CategoryEditState>;
  moveVideoAction: (
    move: StudioVideoSubcategoryMove,
  ) => Promise<StudioVideoSubcategoryMoveResult>;
  moving: boolean;
  onMoveTypeChange: (value: MoveType | null) => void;
}) {
  const [preview, setPreview] = useState<Record<number, CategoryVideo[]>>(() =>
    initialPreview(subcategories),
  );
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completedKeys, setCompletedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const router = useRouter();
  const invalidateStudioContent = useInvalidateStudioContent();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  function cancelMoving(force = false) {
    if (submitting && !force) return;
    setPreview(initialPreview(subcategories));
    setMoves([]);
    setConfirmOpen(false);
    setCompletedKeys(new Set());
    setSubmitError("");
    onMoveTypeChange(null);
  }

  function startMoving() {
    setPreview(initialPreview(subcategories));
    setMoves([]);
    setCompletedKeys(new Set());
    setSubmitError("");
    onMoveTypeChange(type);
  }

  async function syncAfterMove() {
    await invalidateStudioContent().catch(() => undefined);
    router.refresh();
  }

  async function closeConfirmation() {
    if (submitting) return;
    if (completedKeys.size) {
      await syncAfterMove();
      cancelMoving();
      toast.add({
        title: `${completedKeys.size} movimentação(ões) concluída(s).`,
        type: "success",
      });
      return;
    }
    setConfirmOpen(false);
  }

  async function confirmMoves() {
    if (submitting || !moves.length) return;
    setSubmitting(true);
    setSubmitError("");
    const completed = new Set(completedKeys);
    for (const move of moves) {
      if (completed.has(moveKey(move))) continue;
      try {
        const result = await moveVideoAction({
          publicId: move.publicId,
          sourceId: move.fromId,
          destinationId: move.toId,
          type,
        });
        if (!result.ok)
          throw new Error(
            result.message ?? "Não foi possível mover o conteúdo.",
          );
        completed.add(moveKey(move));
        setCompletedKeys(new Set(completed));
      } catch (error) {
        setSubmitError(
          error instanceof Error ? error.message : "Falha ao mover o conteúdo.",
        );
        await syncAfterMove();
        setSubmitting(false);
        return;
      }
    }
    await syncAfterMove();
    setSubmitting(false);
    cancelMoving(true);
    toast.add({
      title: `${completed.size} movimentação(ões) concluída(s).`,
      type: "success",
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const sourceId = event.active.data.current?.subcategoryId as
      | number
      | undefined;
    const videoId = event.active.data.current?.videoId as number | undefined;
    const destinationId = event.over?.data.current?.subcategoryId as
      | number
      | undefined;
    if (!sourceId || !videoId || !destinationId || sourceId === destinationId)
      return;

    setPreview((current) => {
      const source = current[sourceId] ?? [];
      const video = source.find((item) => item.id === videoId);
      if (!video) return current;
      const destination = current[destinationId] ?? [];
      return {
        ...current,
        [sourceId]: source.filter((item) => item.id !== videoId),
        [destinationId]: destination.some((item) => item.id === videoId)
          ? destination
          : [...destination, video],
      };
    });
    setMoves((current) => {
      const ongoing = current.find(
        (move) => move.videoId === videoId && move.toId === sourceId,
      );
      if (ongoing) {
        return destinationId === ongoing.fromId
          ? current.filter((move) => move !== ongoing)
          : current.map((move) =>
              move === ongoing ? { ...move, toId: destinationId } : move,
            );
      }
      const video = preview[sourceId]?.find((item) => item.id === videoId);
      return video
        ? [
            ...current,
            {
              videoId,
              publicId: video.publicId,
              title: video.title,
              fromId: sourceId,
              toId: destinationId,
            },
          ]
        : current;
    });
  }

  if (!subcategories.length)
    return (
      <Empty className="min-h-48 border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconTag aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Nenhuma subcategoria cadastrada</EmptyTitle>
          <EmptyDescription>
            As subcategorias e seus vídeos aparecerão aqui quando forem
            cadastrados.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return (
    <div className="studio-category-subcategories flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {moving ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => cancelMoving()}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={moves.length === 0}
              onClick={() => setConfirmOpen(true)}
            >
              Salvar
            </Button>
          </div>
        ) : (
          <Button type="button" aria-pressed={false} onClick={startMoving}>
            {type === "shorts" ? "Mover Shorts" : "Mover vídeos"}
            <IconArrowsMove data-icon="inline-end" aria-hidden="true" />
          </Button>
        )}
      </div>
      {moving ? (
        <DndContext
          id={`studio-category-move-${type}`}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <div className="flex min-w-0 flex-col gap-8">
            {subcategories.map((subcategory) => (
              <MoveSubcategory
                key={subcategory.id}
                subcategory={subcategory}
                videos={preview[subcategory.id] ?? []}
                movedKeys={
                  new Set(moves.map((move) => `${move.toId}:${move.videoId}`))
                }
                type={type}
              />
            ))}
          </div>
        </DndContext>
      ) : (
        <div className="flex min-w-0 flex-col gap-8">
          {subcategories.map((subcategory) => (
            <div key={subcategory.id} className="flex min-w-0 flex-col gap-3">
              {!subcategory.isActive && (
                <Badge variant="outline">Subcategoria inativa</Badge>
              )}
              {subcategory.videos.length ? (
                <VideoCarousel
                  headingId={`studio-subcategory-${subcategory.id}-${type}-title`}
                  listId={`studio-subcategory-${subcategory.id}-${type}-list`}
                  title={subcategory.name}
                  headingAction={
                    <EditSubcategoryDialog
                      subcategory={subcategory}
                      action={editSubcategoryAction}
                      instanceKey={type}
                    />
                  }
                  videos={subcategory.videos}
                  categorySlug={categorySlug}
                  destination="studio"
                />
              ) : (
                <section
                  aria-labelledby={`studio-subcategory-${subcategory.id}-${type}-title`}
                >
                  <div className="home-recent-heading">
                    <span
                      className="home-recent-heading-icon"
                      aria-hidden="true"
                    >
                      <IconTag stroke={1.8} />
                    </span>
                    <div className="home-recent-heading-copy">
                      <div className="flex min-w-0 items-center gap-2">
                        <h2
                          id={`studio-subcategory-${subcategory.id}-${type}-title`}
                          className="home-recent-heading-title min-w-0 truncate"
                        >
                          {subcategory.name}
                        </h2>
                        <EditSubcategoryDialog
                          subcategory={subcategory}
                          action={editSubcategoryAction}
                          instanceKey={type}
                        />
                      </div>
                    </div>
                  </div>
                  <Empty className="mt-3 min-h-32 border">
                    <EmptyHeader>
                      <EmptyTitle>
                        {type === "shorts"
                          ? "Nenhum Short vinculado"
                          : "Nenhum vídeo vinculado"}
                      </EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                </section>
              )}
            </div>
          ))}
        </div>
      )}
      <MoveConfirmationDialog
        open={confirmOpen}
        onClose={closeConfirmation}
        onConfirm={confirmMoves}
        moves={moves}
        completedKeys={completedKeys}
        submitting={submitting}
        error={submitError}
        subcategories={subcategories}
        type={type}
      />
    </div>
  );
}

function MoveSubcategory({
  subcategory,
  videos,
  movedKeys,
  type,
}: {
  subcategory: Subcategory;
  videos: CategoryVideo[];
  movedKeys: Set<string>;
  type: "videos" | "shorts";
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `subcategory-${subcategory.id}`,
    data: { subcategoryId: subcategory.id },
  });
  const headingId = `studio-subcategory-${subcategory.id}-${type}-move-title`;

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="home-recent-heading-icon" aria-hidden="true">
          <IconTag stroke={1.8} />
        </span>
        <h2
          id={headingId}
          className="home-recent-heading-title min-w-0 truncate"
        >
          {subcategory.name}
        </h2>
        {!subcategory.isActive && <Badge variant="outline">Inativa</Badge>}
        <Badge variant="secondary">
          {videos.length}{" "}
          {type === "shorts"
            ? "Shorts"
            : videos.length === 1
              ? "vídeo"
              : "vídeos"}
        </Badge>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "grid min-h-36 min-w-0 gap-4 rounded-xl border border-dashed p-4 transition-colors sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
          isOver ? "border-primary bg-primary/5" : "border-border bg-muted/20",
        )}
      >
        {videos.length ? (
          videos.map((video) => (
            <MovableVideo
              key={`${subcategory.id}-${video.id}`}
              video={video}
              subcategoryId={subcategory.id}
              moved={movedKeys.has(`${subcategory.id}:${video.id}`)}
            />
          ))
        ) : (
          <p className="col-span-full self-center text-center text-sm text-muted-foreground">
            Solte {type === "shorts" ? "um Short" : "um vídeo"} aqui.
          </p>
        )}
      </div>
    </section>
  );
}

function MovableVideo({
  video,
  subcategoryId,
  moved,
}: {
  video: CategoryVideo;
  subcategoryId: number;
  moved: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `video-${subcategoryId}-${video.id}`,
      data: { subcategoryId, videoId: video.id },
    });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        "relative min-w-0 rounded-lg border bg-card p-2 shadow-xs",
        moved &&
          "border-move-card-border bg-move-card text-move-card-foreground",
        isDragging && "z-10 opacity-80 shadow-lg",
      )}
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
        {video.thumbnailUrl ? (
          <Image
            src={video.thumbnailUrl}
            alt=""
            fill
            sizes="(max-width: 639px) 100vw, (max-width: 1199px) 50vw, 25vw"
            className="object-cover"
          />
        ) : (
          <IconVideo
            className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </div>
      <div className="flex min-w-0 items-start gap-2 pt-2">
        <p className="min-w-0 flex-1 text-sm font-medium">{video.title}</p>
        <button
          type="button"
          className="flex size-8 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={`Arrastar ${video.title} para outra subcategoria`}
          {...attributes}
          {...listeners}
        >
          <IconGripVertical className="size-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function MoveConfirmationDialog({
  open,
  onClose,
  onConfirm,
  moves,
  completedKeys,
  submitting,
  error,
  subcategories,
  type,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  moves: MoveRecord[];
  completedKeys: Set<string>;
  submitting: boolean;
  error: string;
  subcategories: Subcategories;
  type: MoveType;
}) {
  const names = new Map(subcategories.map((item) => [item.id, item.name]));
  const label = type === "shorts" ? "Shorts" : "vídeos";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Confirmar movimentação</DialogTitle>
          <DialogDescription>
            Revise os {label} e as subcategorias de origem e destino antes de
            confirmar.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4">
          <Badge variant="secondary" className="w-fit">
            {moves.length}{" "}
            {type === "shorts"
              ? "Shorts"
              : moves.length === 1
                ? "vídeo"
                : "vídeos"}{" "}
            para mover
          </Badge>
          <ul
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border"
            aria-label="Resumo das movimentações"
          >
            {moves.map((move) => (
              <li
                key={`${move.videoId}-${move.fromId}`}
                className="flex flex-col gap-1 border-b px-4 py-3 last:border-b-0"
              >
                <span className="font-medium">{move.title}</span>
                {completedKeys.has(moveKey(move)) && (
                  <Badge variant="secondary" className="w-fit">
                    Concluído
                  </Badge>
                )}
                <span className="text-sm text-muted-foreground">
                  {names.get(move.fromId) ?? "Subcategoria anterior"} →{" "}
                  {names.get(move.toId) ?? "Subcategoria de destino"}
                </span>
              </li>
            ))}
          </ul>
          <Progress
            value={
              moves.length
                ? Math.round((completedKeys.size / moves.length) * 100)
                : 0
            }
            className="w-full"
          >
            <ProgressLabel>Progresso da movimentação</ProgressLabel>
            <ProgressValue />
          </Progress>
          <p className="text-sm text-muted-foreground" role="status">
            {completedKeys.size} de {moves.length} movimentações concluídas.
          </p>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error} Você pode tentar novamente apenas os itens pendentes.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            {completedKeys.size ? "Fechar e atualizar" : "Voltar"}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={submitting || completedKeys.size === moves.length}
          >
            {submitting
              ? "Movendo..."
              : completedKeys.size
                ? "Tentar novamente"
                : "Confirmar movimentação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
