"use client";

import {
  type CollisionDetection,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import {
  IconArrowDown,
  IconArrowsMove,
  IconArrowUp,
  IconGripVertical,
  IconTag,
  IconVideo,
} from "@tabler/icons-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useId, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useInvalidateStudioContent } from "@/hooks/queries/use-studio-content";
import {
  moveLayoutVideo,
  moveLayoutVideoToPosition,
} from "@/lib/studio/categories/layout-preview";
import {
  type StudioVideoLayout,
  type StudioVideoOrderResult,
  sameVideoOrder,
} from "@/lib/studio/categories/order-contract";
import type { listStudioCategoryVideos } from "@/lib/studio/categories/videos";
import { cn } from "@/lib/utils";

type Subcategories = Awaited<ReturnType<typeof listStudioCategoryVideos>>;
type Video = Subcategories[number]["videos"][number];
const cardId = (subcategoryId: number, videoId: number) =>
  `video-${subcategoryId}-${videoId}`;
type Insertion = {
  subcategoryId: number;
  index: number;
  anchorId?: number;
  side: "before" | "after";
};

type PositionMove = {
  sourceId: number;
  videoId: number;
  destinationId: number;
  position: number;
};

export function VideoLayoutEditor({
  subcategories,
  type,
  action,
  onDone,
}: {
  subcategories: Subcategories;
  type: "videos" | "shorts";
  action: (input: StudioVideoLayout) => Promise<StudioVideoOrderResult>;
  onDone: () => void;
}) {
  const [baseline] = useState(
    () =>
      Object.fromEntries(
        subcategories.map((subcategory) => [
          subcategory.id,
          [...subcategory.videos],
        ]),
      ) as Record<number, Video[]>,
  );
  const [preview, setPreview] = useState(baseline);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [insertion, setInsertion] = useState<Insertion | null>(null);
  const [draggedVideo, setDraggedVideo] = useState<Video | null>(null);
  const [positionMove, setPositionMove] = useState<PositionMove | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const busy = useRef(false);
  const router = useRouter();
  const invalidate = useInvalidateStudioContent();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const changes = subcategories
    .map((subcategory) => ({
      subcategoryId: subcategory.id,
      expectedIds: baseline[subcategory.id].map((video) => video.id),
      videoIds: preview[subcategory.id].map((video) => video.id),
    }))
    .filter((group) => !sameVideoOrder(group.expectedIds, group.videoIds));
  const label = type === "shorts" ? "Shorts" : "vídeos";

  function moveToPosition(move: PositionMove) {
    if (busy.current) return;
    setPreview((current) =>
      moveLayoutVideoToPosition(
        current,
        move.sourceId,
        move.destinationId,
        move.videoId,
        move.position,
      ),
    );
    setAnnouncement(
      "Posição atualizada na prévia. Salve para aplicar as alterações.",
    );
    setError("");
  }

  const detectCollision = useCallback<CollisionDetection>((args) => {
    pointer.current = args.pointerCoordinates;
    if (!args.pointerCoordinates) return closestCenter(args);
    const hits = pointerWithin(args);
    const cards = hits.filter(
      (hit) =>
        args.droppableContainers.find((container) => container.id === hit.id)
          ?.data.current?.kind === "video",
    );
    if (cards.length) return cards;
    const group = hits.find(
      (hit) =>
        args.droppableContainers.find((container) => container.id === hit.id)
          ?.data.current?.kind === "subcategory",
    );
    if (!group) return [];
    const groupId = args.droppableContainers.find(
      (container) => container.id === group.id,
    )?.data.current?.subcategoryId;
    const candidates = args.droppableContainers.filter(
      (container) =>
        container.data.current?.kind === "video" &&
        container.data.current?.subcategoryId === groupId,
    );
    return candidates.length
      ? closestCenter({ ...args, droppableContainers: candidates })
      : [group];
  }, []);

  function findInsertion({
    active,
    over,
    delta,
  }: DragMoveEvent): Insertion | null {
    if (!over) return null;
    const sourceId = active.data.current?.subcategoryId as number | undefined;
    const destinationId = over.data.current?.subcategoryId as
      | number
      | undefined;
    const videoId = active.data.current?.videoId as number | undefined;
    const overVideoId = over.data.current?.videoId as number | undefined;
    if (!sourceId || !destinationId || !videoId) return null;
    const items = preview[destinationId];
    if (!items) return null;
    const anchor = items.findIndex((item) => item.id === overVideoId);
    let side: "before" | "after" =
      delta.x > 0 || delta.y > 0 ? "after" : "before";
    if (pointer.current) {
      if (pointer.current.y < over.rect.top) side = "before";
      else if (pointer.current.y > over.rect.bottom) side = "after";
      else {
        const before = window.matchMedia("(min-width: 640px)").matches
          ? pointer.current.x < over.rect.left + over.rect.width / 2
          : pointer.current.y < over.rect.top + over.rect.height / 2;
        side = before ? "before" : "after";
      }
    }
    const index =
      anchor < 0 ? items.length : anchor + (side === "after" ? 1 : 0);
    const from = preview[sourceId]?.findIndex((item) => item.id === videoId);
    if (
      sourceId === destinationId &&
      (index === from || index === (from ?? -1) + 1)
    )
      return null;
    return { subcategoryId: destinationId, index, anchorId: overVideoId, side };
  }
  function updateInsertion(event: DragMoveEvent) {
    const next = findInsertion(event);
    setInsertion((current) =>
      current?.subcategoryId === next?.subcategoryId &&
      current?.index === next?.index &&
      current?.anchorId === next?.anchorId &&
      current?.side === next?.side
        ? current
        : next,
    );
    setAnnouncement(
      next
        ? `Soltar na posição ${next.index + 1} de ${subcategories.find((group) => group.id === next.subcategoryId)?.name}. A grade só muda ao soltar.`
        : "Arraste até o marcador da posição desejada.",
    );
  }
  function handleDragEnd(event: DragEndEvent) {
    const target = findInsertion(event);
    setInsertion(null);
    setDraggedVideo(null);
    pointer.current = null;
    if (busy.current || !target) return;
    const sourceId = event.active.data.current?.subcategoryId as number;
    const videoId = event.active.data.current?.videoId as number;
    setPreview((current) =>
      moveLayoutVideo(
        current,
        sourceId,
        target.subcategoryId,
        videoId,
        target.index,
      ),
    );
    setAnnouncement(
      "Prévia atualizada. Salve para aplicar a nova ordem e as movimentações.",
    );
    setError("");
  }
  async function save() {
    if (busy.current || !changes.length) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await action({ type, subcategories: changes });
      if (!result.ok)
        throw new Error(
          result.message ?? "Não foi possível salvar as alterações.",
        );
      await invalidate().catch(() => undefined);
      startTransition(() => {
        router.refresh();
        onDone();
      });
      toast.add({
        title: "Alterações salvas",
        description: "A ordem e as subcategorias dos vídeos foram atualizadas.",
        type: "success",
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar as alterações. Tente novamente.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="studio-category-subcategories flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 max-sm:sticky max-sm:top-15 max-sm:z-10 max-sm:border-b max-sm:bg-background max-sm:py-3">
        <p className="text-sm text-muted-foreground">
          <span className="sm:hidden">
            Use as setas para ordenar ou Mover para escolher a posição.
          </span>
          <span className="hidden sm:inline">
            Arraste pela alça até o traço da posição desejada. Os vídeos só
            mudam de lugar quando você soltar.
          </span>
        </p>
        <div className="flex items-center gap-2 max-sm:w-full">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onDone}
            className="max-sm:h-11 max-sm:flex-1"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!changes.length || saving}
            onClick={() => setConfirmOpen(true)}
            className="max-sm:h-11 max-sm:flex-1"
          >
            Salvar
          </Button>
        </div>
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <DndContext
        id={`studio-category-move-${type}`}
        sensors={sensors}
        collisionDetection={detectCollision}
        onDragStart={({ active }) => {
          pointer.current = null;
          setInsertion(null);
          setDraggedVideo(
            preview[active.data.current?.subcategoryId]?.find(
              (video) => video.id === active.data.current?.videoId,
            ) ?? null,
          );
        }}
        onDragMove={updateInsertion}
        onDragOver={updateInsertion}
        onDragCancel={() => {
          setInsertion(null);
          setDraggedVideo(null);
          pointer.current = null;
          setAnnouncement("Arraste cancelado. A ordem foi mantida.");
        }}
        onDragEnd={handleDragEnd}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Pressione espaço para pegar o vídeo, use as setas para mover e espaço para soltar. Escape cancela o arraste.",
          },
        }}
      >
        <div className="flex min-w-0 flex-col gap-8">
          {subcategories.map((subcategory) => (
            <VideoGroup
              key={subcategory.id}
              subcategory={subcategory}
              videos={preview[subcategory.id]}
              baseline={baseline[subcategory.id]}
              saving={saving}
              type={type}
              insertion={
                insertion?.subcategoryId === subcategory.id ? insertion : null
              }
              onStep={(videoId, position) =>
                moveToPosition({
                  sourceId: subcategory.id,
                  destinationId: subcategory.id,
                  videoId,
                  position,
                })
              }
              onMove={(videoId, position) =>
                setPositionMove({
                  sourceId: subcategory.id,
                  destinationId: subcategory.id,
                  videoId,
                  position,
                })
              }
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null} transition="none">
          {draggedVideo && (
            <div
              aria-hidden="true"
              data-drag-preview
              className="pointer-events-none rounded-lg border bg-card p-2 text-card-foreground shadow-xl"
            >
              <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
                {draggedVideo.thumbnailUrl ? (
                  <Image
                    src={draggedVideo.thumbnailUrl}
                    alt=""
                    fill
                    sizes="(max-width: 639px) 100vw, (max-width: 1199px) 50vw, 25vw"
                    className="object-cover"
                  />
                ) : (
                  <IconVideo className="absolute inset-0 m-auto size-8 text-muted-foreground" />
                )}
              </div>
              <p className="pt-2 text-sm font-medium">{draggedVideo.title}</p>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <VideoPositionDialog
        value={positionMove}
        subcategories={subcategories}
        preview={preview}
        onChange={setPositionMove}
        onApply={(move) => {
          moveToPosition(move);
          setPositionMove(null);
        }}
      />
      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!busy.current) setConfirmOpen(open);
        }}
      >
        <DialogContent
          data-lenis-prevent
          showCloseButton={!saving}
          className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden sm:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>Confirmar alterações</DialogTitle>
            <DialogDescription>
              Revise a nova ordem e as subcategorias dos {label}. Todas as
              alterações serão salvas juntas.
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain">
            {changes.map((group) => (
              <section
                key={group.subcategoryId}
                className="flex flex-col gap-2 rounded-lg border p-3"
              >
                <h3 className="font-medium">
                  {
                    subcategories.find(
                      (subcategory) => subcategory.id === group.subcategoryId,
                    )?.name
                  }
                </h3>
                {preview[group.subcategoryId].length ? (
                  <ol
                    className="flex flex-col gap-2"
                    aria-label={`Nova ordem da subcategoria ${group.subcategoryId}`}
                  >
                    {preview[group.subcategoryId].map((video, index) => (
                      <li key={video.id} className="flex items-start gap-2">
                        <Badge variant="secondary">#{index + 1}</Badge>
                        <span className="min-w-0 wrap-anywhere">
                          {video.title}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhum {type === "shorts" ? "Short" : "vídeo"} vinculado
                    após a alteração.
                  </p>
                )}
              </section>
            ))}
          </div>
          <div>
            {error && (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível salvar</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setConfirmOpen(false)}
              className="max-sm:h-11"
            >
              Voltar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="max-sm:h-11"
            >
              {saving && <Spinner data-icon="inline-start" />}
              {saving ? "Salvando..." : "Confirmar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VideoGroup({
  subcategory,
  videos,
  baseline,
  saving,
  type,
  insertion,
  onStep,
  onMove,
}: {
  subcategory: Subcategories[number];
  videos: Video[];
  baseline: Video[];
  saving: boolean;
  type: "videos" | "shorts";
  insertion: Insertion | null;
  onStep: (videoId: number, position: number) => void;
  onMove: (videoId: number, position: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `subcategory-${subcategory.id}`,
    data: { subcategoryId: subcategory.id, kind: "subcategory" },
    disabled: saving,
  });
  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby={`move-title-${subcategory.id}-${type}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="home-recent-heading-icon" aria-hidden="true">
          <IconTag stroke={1.8} />
        </span>
        <h2
          id={`move-title-${subcategory.id}-${type}`}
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
      <SortableContext
        items={videos.map((video) => cardId(subcategory.id, video.id))}
        strategy={rectSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={cn(
            "relative grid min-h-24 min-w-0 gap-3 rounded-xl border border-dashed p-2 sm:min-h-36 sm:grid-cols-2 sm:gap-4 sm:p-4 xl:grid-cols-3 2xl:grid-cols-4",
            isOver
              ? "border-primary bg-primary/5"
              : "border-border bg-muted/20",
          )}
        >
          {videos.length ? (
            videos.map((video, index) => (
              <MovableVideo
                key={cardId(subcategory.id, video.id)}
                video={video}
                subcategoryId={subcategory.id}
                position={index + 1}
                changed={baseline[index]?.id !== video.id}
                saving={saving}
                insertionSide={
                  insertion?.anchorId === video.id ? insertion.side : undefined
                }
                insertionIndex={insertion?.index}
                last={index === videos.length - 1}
                onStep={(direction) => onStep(video.id, index + direction)}
                onMove={() => onMove(video.id, index)}
              />
            ))
          ) : (
            <div className="relative col-span-full flex items-center justify-center">
              {insertion && (
                <InsertionMarker side="before" index={0} className="left-2" />
              )}
              <p className="text-center text-sm text-muted-foreground">
                Solte {type === "shorts" ? "um Short" : "um vídeo"} aqui.
              </p>
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
}

function MovableVideo({
  video,
  subcategoryId,
  position,
  changed,
  saving,
  insertionSide,
  insertionIndex,
  last,
  onStep,
  onMove,
}: {
  video: Video;
  subcategoryId: number;
  position: number;
  changed: boolean;
  saving: boolean;
  insertionSide?: "before" | "after";
  insertionIndex?: number;
  last: boolean;
  onStep: (direction: -1 | 1) => void;
  onMove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useSortable({
      id: cardId(subcategoryId, video.id),
      data: { subcategoryId, videoId: video.id, kind: "video" },
      disabled: saving,
      transition: null,
    });
  return (
    <article
      ref={setNodeRef}
      aria-label={`${video.title}, posição ${position}`}
      className={cn(
        "relative min-w-0 rounded-lg border bg-card p-2 shadow-xs max-sm:grid max-sm:grid-cols-[5rem_minmax(0,1fr)] max-sm:gap-x-3 max-sm:gap-y-2",
        changed &&
          "border-move-card-border bg-move-card text-move-card-foreground",
        isDragging && "opacity-40",
      )}
    >
      {insertionSide && (
        <InsertionMarker side={insertionSide} index={insertionIndex ?? 0} />
      )}
      <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
        {video.thumbnailUrl ? (
          <Image
            src={video.thumbnailUrl}
            alt=""
            fill
            sizes="(max-width: 639px) 80px, (max-width: 1199px) 50vw, 25vw"
            className="object-cover"
          />
        ) : (
          <IconVideo
            className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        )}
        <Badge
          variant="default"
          className="absolute top-1 left-1 tabular-nums sm:top-2 sm:left-2"
          aria-label={`Posição ${position} na subcategoria`}
        >
          #{position}
        </Badge>
      </div>
      <div className="flex min-w-0 items-start gap-2 sm:pt-2">
        <p className="min-w-0 flex-1 wrap-anywhere text-sm font-medium">
          {video.title}
        </p>
        <Button
          ref={setActivatorNodeRef}
          type="button"
          variant="ghost"
          size="icon"
          className="hidden touch-none cursor-grab active:cursor-grabbing sm:inline-flex"
          {...attributes}
          {...listeners}
          aria-label={`Arrastar ${video.title}, posição ${position}`}
          disabled={saving}
        >
          <IconGripVertical aria-hidden="true" />
        </Button>
      </div>
      <div className="col-span-full flex items-center gap-2 sm:hidden">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11"
          aria-label={`Subir ${video.title}`}
          disabled={saving || position === 1}
          onClick={() => onStep(-1)}
        >
          <IconArrowUp aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11"
          aria-label={`Descer ${video.title}`}
          disabled={saving || last}
          onClick={() => onStep(1)}
        >
          <IconArrowDown aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 flex-1"
          aria-label={`Mover ${video.title}`}
          disabled={saving}
          onClick={onMove}
        >
          <IconArrowsMove data-icon="inline-start" aria-hidden="true" />
          Mover
        </Button>
      </div>
    </article>
  );
}

function VideoPositionDialog({
  value,
  subcategories,
  preview,
  onChange,
  onApply,
}: {
  value: PositionMove | null;
  subcategories: Subcategories;
  preview: Record<number, Video[]>;
  onChange: (value: PositionMove | null) => void;
  onApply: (value: PositionMove) => void;
}) {
  const id = useId();
  const video =
    value && preview[value.sourceId]?.find((item) => item.id === value.videoId);
  const destination = value
    ? preview[value.destinationId].filter((item) => item.id !== value.videoId)
    : [];
  return (
    <Dialog
      open={!!value}
      onOpenChange={(open) => {
        if (!open) onChange(null);
      }}
    >
      <DialogContent
        data-lenis-prevent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>Mover para outra posição</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {video?.title}
          </DialogDescription>
        </DialogHeader>
        {value && (
          <form
            className="flex min-w-0 flex-col gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              onApply(value);
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${id}-group`}>Subcategoria</FieldLabel>
                <NativeSelect
                  id={`${id}-group`}
                  className="w-full [&_select]:h-11 [&_select]:text-base"
                  value={value.destinationId}
                  onChange={(event) => {
                    const destinationId = Number(event.target.value);
                    onChange({
                      ...value,
                      destinationId,
                      position: preview[destinationId].filter(
                        (item) => item.id !== value.videoId,
                      ).length,
                    });
                  }}
                >
                  {subcategories.map((group) => (
                    <NativeSelectOption key={group.id} value={group.id}>
                      {group.name}
                      {!group.isActive ? " (inativa)" : ""}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-position`}>Posição</FieldLabel>
                <NativeSelect
                  id={`${id}-position`}
                  className="w-full [&_select]:h-11 [&_select]:text-base"
                  value={value.position}
                  onChange={(event) =>
                    onChange({ ...value, position: Number(event.target.value) })
                  }
                >
                  {Array.from(
                    { length: destination.length + 1 },
                    (_, index) => (
                      <NativeSelectOption key={index} value={index}>
                        {index + 1}
                        {index === 0
                          ? " · Início"
                          : index === destination.length
                            ? " · Final"
                            : ""}
                      </NativeSelectOption>
                    ),
                  )}
                </NativeSelect>
              </Field>
            </FieldGroup>
            <p className="text-sm text-muted-foreground">
              A mudança entra na prévia. Use Salvar para aplicar todas as
              alterações.
            </p>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="max-sm:h-11"
                onClick={() => onChange(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="max-sm:h-11">
                Mover na prévia
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InsertionMarker({
  side,
  index,
  className,
}: {
  side: "before" | "after";
  index: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-insertion-marker
      data-position={index + 1}
      className={cn(
        "pointer-events-none absolute z-10 bg-primary max-sm:inset-x-1 max-sm:h-0.5 sm:inset-y-1 sm:w-0.5",
        side === "before"
          ? "max-sm:-top-2.5 sm:-left-2.5"
          : "max-sm:-bottom-2.5 sm:-right-2.5",
        className,
      )}
    >
      <span className="absolute bg-primary max-sm:left-0 max-sm:-top-1 max-sm:h-2.5 max-sm:w-0.5 sm:-left-1 sm:top-0 sm:h-0.5 sm:w-2.5" />
      <span className="absolute bg-primary max-sm:right-0 max-sm:-top-1 max-sm:h-2.5 max-sm:w-0.5 sm:-left-1 sm:bottom-0 sm:h-0.5 sm:w-2.5" />
    </div>
  );
}
