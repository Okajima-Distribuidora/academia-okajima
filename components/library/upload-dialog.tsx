"use client";
import { IconFileTypePdf, IconX } from "@tabler/icons-react";
import { ConfigProvider as AntConfigProvider, Input as AntInput } from "antd";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { type DragEvent, useEffect, useRef, useState } from "react";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { UploadDropAnimation } from "@/components/studio/uploads/upload-drop-animation";
import {
  UploadCategoryStep,
  UploadSteps,
} from "@/components/studio/uploads/video-upload-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import {
  useLibraryCommand,
  useLibraryUpload,
} from "@/hooks/queries/use-library";
import type { LibraryFolder } from "@/lib/library/contracts";
import { validateUploadMetadata } from "@/lib/library/rules";
import { libraryTransferProgress } from "@/lib/library/upload-progress";
import { cn } from "@/lib/utils";
import { LibraryVisibilityField } from "./file-status-fields";
import { ThumbnailActions } from "./thumbnail-actions";
import { LibraryThumbnailDialog } from "./thumbnail-dialog";

const { TextArea: AntTextArea } = AntInput;

export function LibraryUploadDialog({
  folders,
  open,
  onOpenChange: setOpen,
}: {
  folders: LibraryFolder[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [step, setStep] = useState<"details" | "category">("details");
  const [privacy, setPrivacy] = useState<"public" | "unlisted" | "private">(
    "unlisted",
  );
  const [file, setFile] = useState<File | null>(null);
  const [accepting, setAccepting] = useState(false);
  const acceptedFile = useRef<File | null>(null);
  const dragDepth = useRef(0);
  const [cover, setCover] = useState<File | null>(null);
  const [customCovers, setCustomCovers] = useState<File[]>([]);
  const uploadedCovers = useRef(new Map<File, string>());
  const [automaticCover, setAutomaticCover] = useState<File | null>(null);
  const [generatingCover, setGeneratingCover] = useState(false);
  const [coverError, setCoverError] = useState("");
  const selectedCover = cover ?? automaticCover;
  function removeCover(image: File) {
    const images = [
      ...(automaticCover ? [automaticCover] : []),
      ...customCovers,
    ];
    const index = images.indexOf(image);
    const remaining = images.filter((candidate) => candidate !== image);
    const next = remaining[index % Math.max(remaining.length, 1)] ?? null;
    if (image === automaticCover) setAutomaticCover(null);
    setCustomCovers((items) =>
      items.filter((candidate) => candidate !== image),
    );
    if (image === selectedCover) setCover(next);
  }
  useEffect(() => {
    setAutomaticCover(null);
    setCoverError("");
    if (!file) {
      setGeneratingCover(false);
      return;
    }
    const controller = new AbortController();
    setGeneratingCover(true);
    void import("@/lib/library/pdf-thumbnail")
      .then(({ createPdfThumbnail }) =>
        createPdfThumbnail(file, controller.signal),
      )
      .then((image) => {
        if (!controller.signal.aborted) setAutomaticCover(image);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setCoverError(
            "Não foi possível gerar a miniatura. Você pode enviar uma imagem personalizada.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setGeneratingCover(false);
      });
    return () => controller.abort();
  }, [file]);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedCover) {
      setCoverPreview(null);
      return;
    }
    const url = URL.createObjectURL(selectedCover);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedCover]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subcategory, setSubcategory] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [overallProgress, setOverallProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Keep the draft on retry, so a failed transfer does not create another document.
  const documentId = useRef<number | null>(null);
  const pdfDone = useRef(false);
  const command = useLibraryCommand();
  const upload = useLibraryUpload(0);
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const requested =
    pathname === "/studio/biblioteca" && searchParams.get("enviar") === "1";
  useEffect(() => {
    if (requested) setOpen(true);
  }, [requested, setOpen]);
  const [preparingThumbnail, setPreparingThumbnail] = useState(false);
  const busy = stage !== null || preparingThumbnail;
  function completeFileAcceptance() {
    const selected = acceptedFile.current;
    if (!selected) return;
    acceptedFile.current = null;
    setAccepting(false);
    setFile(selected);
    setTitle(selected.name.replace(/\.pdf$/i, ""));
  }
  function chooseFile(selected?: File) {
    if (!selected || busy || acceptedFile.current) return;
    try {
      validateUploadMetadata("pdf", selected.type, selected.size);
      if (file) {
        setFile(selected);
        setTitle(selected.name.replace(/\.pdf$/i, ""));
      } else {
        dragDepth.current = 0;
        acceptedFile.current = selected;
        setDragging(false);
        setAccepting(true);
      }
      setError(null);
      pdfDone.current = false;
      setOverallProgress(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Arquivo inválido.");
    }
  }
  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (busy || accepting) return;
    dragDepth.current += 1;
    setDragging(true);
  }
  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (busy || accepting) return;
    event.dataTransfer.dropEffect = "copy";
  }
  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (busy || accepting) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }
  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (busy || accepting) return;
    dragDepth.current = 0;
    setDragging(false);
    if (event.dataTransfer.files.length !== 1) {
      setError("Selecione um PDF por vez.");
      return;
    }
    chooseFile(event.dataTransfer.files[0]);
  }
  function reset() {
    dragDepth.current = 0;
    acceptedFile.current = null;
    setDragging(false);
    setAccepting(false);
    setPrivacy("unlisted");
    setStep("details");
    setFile(null);
    setCover(null);
    setCustomCovers([]);
    uploadedCovers.current.clear();
    setTitle("");
    setDescription("");
    setSubcategory([]);
    setError(null);
    documentId.current = null;
    pdfDone.current = false;
    setOverallProgress(0);
    upload.reset();
    command.reset();
  }
  async function submit() {
    if (!file || busy || (generatingCover && !cover)) return;
    setError(null);
    if (privacy !== "unlisted" && !subcategory.length) {
      setError("Selecione ao menos uma subcategoria para publicar.");
      setStep("category");
      return;
    }
    setStage("Preparando arquivo…");
    const candidates = [
      ...(automaticCover ? [automaticCover] : []),
      ...customCovers,
    ];
    const totalBytes =
      file.size + candidates.reduce((sum, image) => sum + image.size, 0);
    let completedBytes =
      (pdfDone.current ? file.size : 0) +
      candidates.reduce(
        (sum, image) =>
          sum + (uploadedCovers.current.has(image) ? image.size : 0),
        0,
      );
    setOverallProgress(libraryTransferProgress(completedBytes, 0, totalBytes));
    function trackTransfer(current: File, label: string) {
      return (loadedBytes: number) => {
        setOverallProgress(
          libraryTransferProgress(completedBytes, loadedBytes, totalBytes),
        );
        setStage(
          loadedBytes >= current.size
            ? `Validando ${label}…`
            : `Enviando ${label}…`,
        );
      };
    }
    try {
      validateUploadMetadata("pdf", file.type, file.size);
      if (selectedCover)
        validateUploadMetadata("cover", selectedCover.type, selectedCover.size);
      if (!documentId.current) {
        const created = await command.mutateAsync({
          action: "create",
          title: title.trim(),
        });
        if (!created.id) throw new Error("Não foi possível criar o arquivo.");
        documentId.current = created.id;
      }
      const id = documentId.current;
      await command.mutateAsync({
        action: "save",
        id,
        title: title.trim(),
        description,
        tags: "",
        subcategoryIds: subcategory,
      });
      if (!pdfDone.current) {
        setStage("Enviando e validando PDF…");
        await upload.mutateAsync({
          file,
          kind: "pdf",
          documentId: id,
          onTransferProgress: trackTransfer(file, "PDF"),
        });
        pdfDone.current = true;
        completedBytes += file.size;
      }
      for (const [image, uploadId] of uploadedCovers.current) {
        if (!candidates.includes(image)) {
          await command.mutateAsync({ action: "remove-cover", id, uploadId });
          uploadedCovers.current.delete(image);
        }
      }
      for (const image of candidates) {
        if (uploadedCovers.current.has(image)) continue;
        setStage("Enviando e validando miniaturas…");
        const uploadId = await upload.mutateAsync({
          file: image,
          kind: "cover",
          documentId: id,
          onTransferProgress: trackTransfer(image, "miniatura"),
        });
        uploadedCovers.current.set(image, uploadId);
        completedBytes += image.size;
      }
      setStage("Salvando detalhes do arquivo…");
      setOverallProgress(97);
      if (selectedCover) {
        const uploadId = uploadedCovers.current.get(selectedCover);
        if (uploadId)
          await command.mutateAsync({ action: "select-cover", id, uploadId });
      }
      if (privacy !== "unlisted") {
        setOverallProgress(99);
        setStage("Publicando arquivo…");
        await command.mutateAsync({
          action: "visibility",
          privacy,
          id,
          requestId: crypto.randomUUID(),
        });
      }
      setOverallProgress(100);
      setOpen(false);
      reset();
      router.push(`/studio/biblioteca/${id}`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Falha no envio. Tente novamente.",
      );
    } finally {
      setStage(null);
    }
  }
  const categories = folders.map((folder) => ({
    id: folder.id,
    name: folder.name,
    slug: "",
    description: null,
    sortOrder: 0,
    isActive: folder.active !== false,
    subcategories: folder.subcategories.map((sub) => ({
      id: sub.id,
      categoryId: folder.id,
      name: sub.name,
      slug: "",
      description: null,
      sortOrder: 0,
      isActive: sub.active !== false,
      videosCount: 0,
    })),
  }));
  return (
    <Dialog
      open={open}
      disablePointerDismissal={!!file || busy || accepting}
      onOpenChange={(next) => {
        if (busy || accepting) return;
        setOpen(next);
        if (!next && requested) {
          const params = new URLSearchParams(searchParams.toString());
          params.delete("enviar");
          window.history.replaceState(
            null,
            "",
            `${pathname}${params.size ? `?${params}` : ""}${window.location.hash}`,
          );
        }
        if (!next && !documentId.current) reset();
      }}
    >
      <DialogContent
        showCloseButton={false}
        onDragEnter={file ? undefined : handleDragEnter}
        onDragOver={file ? undefined : handleDragOver}
        onDragLeave={file ? undefined : handleDragLeave}
        onDrop={file ? undefined : handleDrop}
        className={cn(
          "h-[calc(100dvh-1rem)] max-h-[50rem] max-w-[calc(100%-1rem)] gap-0 overflow-hidden rounded-lg p-0 sm:h-[calc(100dvh-2rem)] sm:max-w-240",
          file ? "grid-rows-[auto_auto_1fr_auto]" : "grid-rows-[auto_1fr]",
        )}
      >
        <DialogHeader className="flex-row items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-1">
            <DialogTitle className="truncate text-lg">
              {file ? title || file.name : "Enviar arquivo"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Envie um PDF e preencha seus detalhes. O cadastro será salvo como
              não listado.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label="Fechar envio de arquivo"
                disabled={busy || accepting}
              />
            }
          >
            <IconX aria-hidden />
          </DialogClose>
        </DialogHeader>
        {file && (
          <UploadSteps
            currentStep={step}
            onStepChange={setStep}
            label="Etapas do arquivo"
          />
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-label="Selecionar PDF"
          disabled={busy || accepting || pdfDone.current}
          onChange={(e) => {
            chooseFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {!file ? (
          <div
            className={cn(
              "flex h-full min-h-0 flex-col border border-transparent transition-colors",
              dragging && "border-dashed border-primary bg-primary/10",
            )}
          >
            <Empty className="h-full min-h-0 flex-1 rounded-none border-0 px-5 py-8">
              <EmptyHeader className="max-w-md gap-3">
                <EmptyMedia className="mb-2 size-48 text-muted-foreground">
                  <UploadDropAnimation
                    phase={
                      accepting ? "accepted" : dragging ? "dragging" : "idle"
                    }
                    label="Enviar PDF"
                    onAcceptedAnimationComplete={completeFileAcceptance}
                  />
                </EmptyMedia>
                <EmptyTitle className="text-base">
                  Arraste e solte um PDF para fazer o envio
                </EmptyTitle>
                <EmptyDescription>
                  Você também pode selecionar o arquivo no seu dispositivo.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  variant="inverse"
                  size="lg"
                  className="rounded-full px-5"
                  disabled={accepting}
                  onClick={() => input.current?.click()}
                >
                  Selecionar arquivo
                </Button>
              </EmptyContent>
            </Empty>
            {error && (
              <p role="alert" className="px-5 text-sm text-destructive">
                {error}
              </p>
            )}
            <footer className="px-5 py-5 text-center text-xs leading-relaxed text-muted-foreground sm:px-8">
              Envie seu arquivo PDF para a biblioteca.
            </footer>
          </div>
        ) : step === "details" ? (
          <div
            data-lenis-prevent
            className="min-h-0 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8"
          >
            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
              <section className="flex min-w-0 flex-col gap-5">
                <h2 className="text-2xl font-semibold">Detalhes</h2>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="library-upload-title">
                      Título
                    </FieldLabel>
                    <Input
                      id="library-upload-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={300}
                      disabled={busy}
                    />
                    <span className="self-end text-xs tabular-nums text-muted-foreground">
                      {title.length}/300
                    </span>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="library-upload-description">
                      Descrição
                    </FieldLabel>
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
                        id="library-upload-description"
                        value={description}
                        maxLength={500}
                        disabled={busy}
                        showCount
                        allowClear
                        autoSize={{ minRows: 6, maxRows: 12 }}
                        className="upload-description-textarea"
                        placeholder="Adicione uma descrição sobre o arquivo."
                        onChange={(event) => setDescription(event.target.value)}
                      />
                    </AntConfigProvider>
                  </Field>
                  <Field>
                    <FieldLabel>Miniatura</FieldLabel>
                    <div className="flex flex-wrap items-start gap-3">
                      {[
                        ...(automaticCover ? [automaticCover] : []),
                        ...customCovers,
                      ].map((image, index) => (
                        <LocalCoverChoice
                          key={index}
                          file={image}
                          active={image === selectedCover}
                          disabled={busy}
                          onRemove={() => removeCover(image)}
                          onSelect={() =>
                            setCover(image === automaticCover ? null : image)
                          }
                        />
                      ))}
                      <LibraryThumbnailDialog
                        onProcessingChange={setPreparingThumbnail}
                        disabled={busy}
                        onSelect={(image) => {
                          setCustomCovers((items) => [...items, image]);
                          setCover(image);
                        }}
                      />
                    </div>
                    {generatingCover && !cover && (
                      <p
                        role="status"
                        className="text-sm text-muted-foreground"
                      >
                        Gerando miniatura da primeira página…
                      </p>
                    )}
                    {coverError && !cover && (
                      <p role="alert" className="text-sm text-destructive">
                        {coverError}
                      </p>
                    )}
                  </Field>
                </FieldGroup>
              </section>
              <div className="flex min-w-0 flex-col gap-5">
                <aside
                  className="h-fit overflow-hidden rounded-md bg-secondary shadow-md"
                  aria-label="Arquivo em envio"
                >
                  <div className="relative grid aspect-video place-items-center overflow-hidden bg-muted-foreground/25 text-muted-foreground">
                    {coverPreview && failedPreview !== coverPreview ? (
                      <Image
                        src={coverPreview}
                        alt="Prévia da capa do arquivo"
                        fill
                        unoptimized
                        className="object-cover object-top"
                        onError={() => setFailedPreview(coverPreview)}
                      />
                    ) : (
                      <IconFileTypePdf
                        className="size-12"
                        aria-label="Arquivo PDF"
                      />
                    )}
                  </div>
                  <div className="flex flex-col gap-4 border-t border-border/60 bg-secondary p-4">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Nome do arquivo
                      </p>
                      <p
                        className="mt-1 truncate text-sm font-medium"
                        title={file.name}
                      >
                        {file.name}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024 / 1024).toLocaleString("pt-BR", {
                        maximumFractionDigits: 2,
                      })}{" "}
                      MB
                    </p>
                    <Button
                      variant="outline"
                      disabled={busy || accepting || pdfDone.current}
                      onClick={() => input.current?.click()}
                    >
                      Trocar arquivo
                    </Button>
                  </div>
                </aside>
                <LibraryVisibilityField
                  file={{
                    id: 0,
                    active: privacy !== "unlisted",
                    privacy,
                    archived: false,
                  }}
                  disabled={busy}
                  onApply={async (selection) => {
                    if (selection.action === "visibility")
                      setPrivacy(selection.privacy);
                    return true;
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <UploadCategoryStep
            categories={categories}
            selectedIds={subcategory}
            onSelectionChange={setSubcategory}
            disabled={busy}
            description="Selecione as subcategorias em que o arquivo será exibido."
          />
        )}
        {file && (
          <footer className="flex flex-col gap-3 border-t px-5 py-4 sm:px-8">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {error}
                  {documentId.current &&
                    " O arquivo foi preservado para nova tentativa."}
                </AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-48 flex-1">
                <Progress value={overallProgress}>
                  <ProgressLabel>
                    {busy
                      ? stage
                      : error
                        ? "Envio interrompido. Tente novamente."
                        : "Pronto para enviar"}
                  </ProgressLabel>
                  <ProgressValue />
                </Progress>
              </div>
              <div className="flex items-center gap-2">
                {error && documentId.current && (
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={
                      <Link href={`/studio/biblioteca/${documentId.current}`} />
                    }
                  >
                    Abrir arquivo
                  </Button>
                )}
                {step === "category" && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setStep("details")}
                  >
                    Voltar
                  </Button>
                )}
                <Button
                  disabled={
                    busy ||
                    !title.trim() ||
                    (step === "category" && generatingCover && !cover)
                  }
                  onClick={() =>
                    step === "details" ? setStep("category") : void submit()
                  }
                >
                  {busy && <Spinner data-icon="inline-start" />}
                  {busy
                    ? "Enviando…"
                    : step === "details"
                      ? "Próximo"
                      : "Enviar e continuar"}
                </Button>
              </div>
            </div>
          </footer>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LocalCoverChoice({
  file,
  active,
  disabled,
  onSelect,
  onRemove,
}: {
  file: File;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const value = URL.createObjectURL(file);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [file]);
  return (
    <div className="relative w-64 max-w-full">
      <Button
        type="button"
        variant="outline"
        aria-label={active ? "Miniatura principal" : "Definir como principal"}
        aria-pressed={active}
        disabled={disabled}
        onClick={onSelect}
        className="relative aspect-video h-auto w-64 max-w-full overflow-hidden p-0"
      >
        {url && (
          <Image
            src={url}
            alt="Miniatura selecionada"
            fill
            unoptimized
            className="object-cover object-top"
          />
        )}
        {active && (
          <span className="absolute right-2 bottom-2 rounded bg-primary px-2 py-1 text-xs text-primary-foreground">
            Principal
          </span>
        )}
      </Button>
      <ThumbnailActions disabled={disabled} onRemove={onRemove} />
    </div>
  );
}
