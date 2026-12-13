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
  IconFileTypePdf,
  IconGripVertical,
  IconTag,
  IconVideo,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "@/components/navigation/app-link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { VideoCarousel } from "@/components/home/video-carousel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import {
  libraryAssetUrl,
  useInvalidateLibrary,
} from "@/hooks/queries/use-library";
import type {
  listStudioCategoryFiles,
  StudioCategoryFile,
} from "@/lib/studio/categories/files";
import type {
  StudioFileSubcategoryMove,
  StudioVideoSubcategoryMoveResult,
} from "@/lib/studio/categories/move-contract";
import type {
  StudioVideoLayout,
  StudioVideoOrderResult,
} from "@/lib/studio/categories/order-contract";
import type { CategoryEditState } from "@/lib/studio/categories/types";
import type { listStudioCategoryVideos } from "@/lib/studio/categories/videos";
import { cn } from "@/lib/utils";
import { EditSubcategoryDialog } from "./edit-subcategory-dialog";
import { VideoLayoutEditor } from "./video-layout-editor";

type Subcategories = Awaited<ReturnType<typeof listStudioCategoryVideos>>;
type Subcategory = Subcategories[number];
type MoveType = "videos" | "shorts" | "files";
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

export function CategorySubcategories({
  subcategories,
  files,
  categorySlug,
  editSubcategoryAction,
  moveFileAction,
  saveVideosAction,
  moveType,
  onMoveTypeChange,
}: {
  subcategories: Subcategories;
  files: Awaited<ReturnType<typeof listStudioCategoryFiles>>;
  saveVideosAction: (
    input: StudioVideoLayout,
  ) => Promise<StudioVideoOrderResult>;
  categorySlug: string;
  editSubcategoryAction: (formData: FormData) => Promise<CategoryEditState>;
  moveFileAction: (
    move: StudioFileSubcategoryMove,
  ) => Promise<StudioVideoSubcategoryMoveResult>;
  moveType: MoveType | null;
  onMoveTypeChange: (value: MoveType | null) => void;
}) {
  return (
    <Tabs defaultValue="videos" onValueChange={() => onMoveTypeChange(null)}>
      <TabsList variant="line" aria-label="Tipo de conteúdo da categoria">
        <TabsTrigger value="videos">Vídeos</TabsTrigger>
        <TabsTrigger value="shorts">Shorts</TabsTrigger>
        <TabsTrigger value="files">Arquivos</TabsTrigger>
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
            saveVideosAction={saveVideosAction}
            moving={moveType === type}
            onMoveTypeChange={onMoveTypeChange}
          />
        </TabsContent>
      ))}
      <TabsContent value="files" className="pt-4">
        <CategoryFiles
          subcategories={subcategories}
          files={files}
          editSubcategoryAction={editSubcategoryAction}
          moveFileAction={moveFileAction}
          moving={moveType === "files"}
          onMoveTypeChange={onMoveTypeChange}
        />
      </TabsContent>
    </Tabs>
  );
}

function CategoryFileCover({ file }: { file: StudioCategoryFile }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-muted">
      {file.cover && !failed ? (
        <Image
          unoptimized
          src={libraryAssetUrl(file.id, "cover", true)}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, 320px"
          className="object-cover object-top"
          onError={() => setFailed(true)}
        />
      ) : (
        <IconFileTypePdf
          className="size-10 text-muted-foreground"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function CategoryFiles({
  subcategories,
  files,
  editSubcategoryAction,
  moveFileAction,
  moving,
  onMoveTypeChange,
}: {
  subcategories: Subcategories;
  files: Awaited<ReturnType<typeof listStudioCategoryFiles>>;
  editSubcategoryAction: (formData: FormData) => Promise<CategoryEditState>;
  moveFileAction: (
    move: StudioFileSubcategoryMove,
  ) => Promise<StudioVideoSubcategoryMoveResult>;
  moving: boolean;
  onMoveTypeChange: (value: MoveType | null) => void;
}) {
  const bySubcategory = new Map(files.map((item) => [item.id, item.files]));
  const initial = () =>
    Object.fromEntries(
      files.map((item) => [item.id, [...item.files]]),
    ) as Record<number, StudioCategoryFile[]>;
  const [preview, setPreview] =
    useState<Record<number, StudioCategoryFile[]>>(initial);
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completedKeys, setCompletedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const router = useRouter();
  const invalidateLibrary = useInvalidateLibrary();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  function cancelMoving(force = false) {
    if (submitting && !force) return;
    setPreview(initial());
    setMoves([]);
    setCompletedKeys(new Set());
    setSubmitError("");
    setConfirmOpen(false);
    onMoveTypeChange(null);
  }

  async function syncAfterMove() {
    await invalidateLibrary().catch(() => undefined);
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
        const result = await moveFileAction({
          fileId: move.videoId,
          sourceId: move.fromId,
          destinationId: move.toId,
        });
        if (!result.ok)
          throw new Error(
            result.message ?? "Não foi possível mover o arquivo.",
          );
        completed.add(moveKey(move));
        setCompletedKeys(new Set(completed));
      } catch (error) {
        setSubmitError(
          error instanceof Error ? error.message : "Falha ao mover o arquivo.",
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
    const fileId = event.active.data.current?.fileId as number | undefined;
    const destinationId = event.over?.data.current?.subcategoryId as
      | number
      | undefined;
    if (!sourceId || !fileId || !destinationId || sourceId === destinationId)
      return;
    const file = preview[sourceId]?.find((item) => item.id === fileId);
    if (!file) return;
    setPreview((current) => ({
      ...current,
      [sourceId]: (current[sourceId] ?? []).filter(
        (item) => item.id !== fileId,
      ),
      [destinationId]: (current[destinationId] ?? []).some(
        (item) => item.id === fileId,
      )
        ? current[destinationId]
        : [...(current[destinationId] ?? []), file],
    }));
    setMoves((current) => {
      const ongoing = current.find(
        (move) => move.videoId === fileId && move.toId === sourceId,
      );
      if (ongoing)
        return destinationId === ongoing.fromId
          ? current.filter((move) => move !== ongoing)
          : current.map((move) =>
              move === ongoing ? { ...move, toId: destinationId } : move,
            );
      return [
        ...current,
        {
          videoId: fileId,
          publicId: String(fileId),
          title: file.title,
          fromId: sourceId,
          toId: destinationId,
        },
      ];
    });
  }
  if (!subcategories.length)
    return (
      <Empty className="min-h-48 border">
        <EmptyHeader>
          <EmptyTitle>Nenhuma subcategoria cadastrada</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <div className="flex justify-end gap-2">
        {moving ? (
          <>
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
              disabled={!moves.length || submitting}
              onClick={() => setConfirmOpen(true)}
            >
              Salvar
            </Button>
          </>
        ) : (
          <Button
            type="button"
            onClick={() => {
              setPreview(initial());
              setMoves([]);
              setCompletedKeys(new Set());
              setSubmitError("");
              onMoveTypeChange("files");
            }}
          >
            Mover arquivos{" "}
            <IconArrowsMove data-icon="inline-end" aria-hidden="true" />
          </Button>
        )}
      </div>
      {moving ? (
        <DndContext
          id="studio-category-move-files"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <div className="flex min-w-0 flex-col gap-8">
            {subcategories.map((subcategory) => (
              <FileMoveSubcategory
                key={subcategory.id}
                subcategory={subcategory}
                files={preview[subcategory.id] ?? []}
                movedKeys={
                  new Set(moves.map((move) => `${move.toId}:${move.videoId}`))
                }
              />
            ))}
          </div>
        </DndContext>
      ) : (
        <div className="flex min-w-0 flex-col gap-8">
          {subcategories.map((subcategory) => {
            const items = bySubcategory.get(subcategory.id) ?? [];
            return (
              <section
                key={subcategory.id}
                className="flex min-w-0 flex-col gap-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="home-recent-heading-icon" aria-hidden="true">
                    <IconTag stroke={1.8} />
                  </span>
                  <h2 className="home-recent-heading-title min-w-0 truncate">
                    {subcategory.name}
                  </h2>
                  <EditSubcategoryDialog
                    subcategory={subcategory}
                    action={editSubcategoryAction}
                    instanceKey="files"
                  />
                  {!subcategory.isActive && (
                    <Badge variant="outline">Inativa</Badge>
                  )}
                  <Badge variant="secondary">
                    {items.length} {items.length === 1 ? "arquivo" : "arquivos"}
                  </Badge>
                </div>
                {items.length ? (
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {items.map((file) => (
                      <Link
                        key={file.id}
                        href={`/studio/biblioteca/${file.id}`}
                        className="min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Card className="h-full transition-shadow hover:ring-2 hover:ring-ring/40">
                          <CardContent>
                            <CategoryFileCover file={file} />
                          </CardContent>
                          <CardHeader>
                            <CardTitle className="line-clamp-2">
                              {file.title}
                            </CardTitle>
                            <Badge variant="secondary" className="w-fit">
                              {file.status}
                            </Badge>
                            {file.description && (
                              <p className="line-clamp-2 text-sm text-muted-foreground">
                                {file.description}
                              </p>
                            )}
                          </CardHeader>
                        </Card>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <Empty className="min-h-32 border">
                    <EmptyHeader>
                      <EmptyTitle>Nenhum arquivo vinculado</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                )}
              </section>
            );
          })}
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
        type="files"
      />
    </div>
  );
}

function FileMoveSubcategory({
  subcategory,
  files,
  movedKeys,
}: {
  subcategory: Subcategory;
  files: StudioCategoryFile[];
  movedKeys: Set<string>;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `file-subcategory-${subcategory.id}`,
    data: { subcategoryId: subcategory.id },
  });
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="home-recent-heading-icon" aria-hidden="true">
          <IconTag stroke={1.8} />
        </span>
        <h2 className="home-recent-heading-title min-w-0 truncate">
          {subcategory.name}
        </h2>
        {!subcategory.isActive && <Badge variant="outline">Inativa</Badge>}
        <Badge variant="secondary">
          {files.length} {files.length === 1 ? "arquivo" : "arquivos"}
        </Badge>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "grid min-h-36 min-w-0 gap-4 rounded-xl border border-dashed p-4 transition-colors sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
          isOver ? "border-primary bg-primary/5" : "border-border bg-muted/20",
        )}
      >
        {files.length ? (
          files.map((file) => (
            <MovableFile
              key={`${subcategory.id}-${file.id}`}
              file={file}
              subcategoryId={subcategory.id}
              moved={movedKeys.has(`${subcategory.id}:${file.id}`)}
            />
          ))
        ) : (
          <p className="col-span-full self-center text-center text-sm text-muted-foreground">
            Solte um arquivo aqui.
          </p>
        )}
      </div>
    </section>
  );
}

function MovableFile({
  file,
  subcategoryId,
  moved,
}: {
  file: StudioCategoryFile;
  subcategoryId: number;
  moved: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `file-${subcategoryId}-${file.id}`,
      data: { subcategoryId, fileId: file.id },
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
      <CategoryFileCover file={file} />
      <div className="flex min-w-0 items-start gap-2 pt-2">
        <p className="min-w-0 flex-1 text-sm font-medium">{file.title}</p>
        <button
          type="button"
          className="flex size-8 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={`Arrastar ${file.title} para outra subcategoria`}
          {...attributes}
          {...listeners}
        >
          <IconGripVertical className="size-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function SubcategoryList({
  subcategories,
  categorySlug,
  type,
  editSubcategoryAction,
  saveVideosAction,
  moving,
  onMoveTypeChange,
}: {
  subcategories: Subcategories;
  categorySlug: string;
  type: "videos" | "shorts";
  editSubcategoryAction: (formData: FormData) => Promise<CategoryEditState>;
  saveVideosAction: (
    input: StudioVideoLayout,
  ) => Promise<StudioVideoOrderResult>;
  moving: boolean;
  onMoveTypeChange: (value: MoveType | null) => void;
}) {
  if (moving)
    return (
      <VideoLayoutEditor
        subcategories={subcategories}
        type={type}
        action={saveVideosAction}
        onDone={() => onMoveTypeChange(null)}
      />
    );
  if (!subcategories.length)
    return (
      <Empty className="min-h-48 border">
        <EmptyHeader>
          <EmptyTitle>Nenhuma subcategoria cadastrada</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  return (
    <div className="studio-category-subcategories flex min-w-0 flex-col gap-6">
      <div className="flex justify-end">
        <Button type="button" onClick={() => onMoveTypeChange(type)}>
          {type === "shorts" ? "Mover Shorts" : "Mover vídeos"}
          <IconArrowsMove data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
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
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <EditSubcategoryDialog
                      subcategory={subcategory}
                      action={editSubcategoryAction}
                      instanceKey={type}
                    />
                  </div>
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
                  <span className="home-recent-heading-icon" aria-hidden="true">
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
    </div>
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
  const label =
    type === "shorts" ? "Shorts" : type === "files" ? "arquivos" : "vídeos";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        data-lenis-prevent
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl"
      >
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
              : type === "files"
                ? moves.length === 1
                  ? "arquivo"
                  : "arquivos"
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
