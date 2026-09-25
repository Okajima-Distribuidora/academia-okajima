"use client";

import { IconPhotoPlus } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UploadDropAnimation } from "@/components/studio/uploads/upload-drop-animation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useUploadVideoThumbnail } from "@/hooks/queries/use-upload-video-thumbnail";
import {
  THUMBNAIL_ACCEPT,
  thumbnailFileError,
} from "@/lib/studio/content/thumbnail-upload";

export function VideoThumbnailDialog({
  publicId,
  disabled = false,
}: {
  publicId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const dragDepth = useRef(0);
  const animationDone = useRef<(() => void) | null>(null);
  const upload = useUploadVideoThumbnail(publicId);

  async function send(file: File) {
    if (inFlight.current) return;
    setDragging(false);
    dragDepth.current = 0;
    const error = thumbnailFileError(file);
    if (error) {
      setMessage(error);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const animated = new Promise<void>((resolve) => {
      animationDone.current = resolve;
      timeout = setTimeout(resolve, 5000);
    });
    try {
      await upload.mutateAsync(file);
      await animated;
      router.refresh();
      setOpen(false);
      toast.add({ title: "Miniatura principal atualizada.", type: "success" });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem.",
      );
    } finally {
      clearTimeout(timeout);
      animationDone.current = null;
      inFlight.current = false;
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (inFlight.current) return;
        setOpen(value);
        setMessage("");
        setDragging(false);
        dragDepth.current = 0;
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="aspect-video h-auto w-64 max-w-full shrink-0 flex-col gap-2 border-dashed"
          />
        }
      >
        <IconPhotoPlus data-icon="inline-start" /> Enviar imagem
      </DialogTrigger>
      <DialogContent
        data-lenis-prevent
        showCloseButton={!busy}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain sm:max-w-160"
      >
        <DialogHeader>
          <DialogTitle>Enviar miniatura</DialogTitle>
          <DialogDescription>JPG ou PNG, até 5 MB.</DialogDescription>
        </DialogHeader>
        <section
          aria-label="Envio de miniatura"
          aria-busy={busy}
          className="flex min-h-80 flex-col items-center justify-center gap-5 rounded-lg border border-dashed p-6 text-center"
          onDragEnter={(event) => {
            event.preventDefault();
            if (!busy) {
              dragDepth.current++;
              setDragging(true);
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = busy ? "none" : "copy";
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (!dragDepth.current) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            dragDepth.current = 0;
            if (event.dataTransfer.files.length !== 1) {
              setMessage("Selecione apenas uma imagem.");
              return;
            }
            void send(event.dataTransfer.files[0]);
          }}
        >
          <div className="size-36">
            <UploadDropAnimation
              phase={busy ? "accepted" : dragging ? "dragging" : "idle"}
              label="Enviar imagem de miniatura"
              onAcceptedAnimationComplete={() => animationDone.current?.()}
            />
          </div>
          <p role="status" className="font-medium">
            {busy
              ? "Enviando miniatura..."
              : dragging
                ? "Solte a imagem aqui"
                : "Arraste e solte uma imagem"}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={THUMBNAIL_ACCEPT}
            className="sr-only"
            aria-label="Imagem da miniatura"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void send(file);
            }}
          />
          <Button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy && <Spinner data-icon="inline-start" />}
            {busy ? "Enviando..." : "Selecionar imagem"}
          </Button>
        </section>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
