"use client";

import { IconUpload } from "@tabler/icons-react";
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
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useLibraryUpload } from "@/hooks/queries/use-library";
import { validateUploadMetadata } from "@/lib/library/rules";

export function LibraryVersionUploadDialog({
  id,
  disabled = false,
  onComplete,
  onBusyChange,
}: {
  id: number;
  disabled?: boolean;
  onComplete?: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const dragDepth = useRef(0);
  const animationDone = useRef<(() => void) | null>(null);
  const upload = useLibraryUpload(id);

  async function send(file: File) {
    if (inFlight.current) return;
    setDragging(false);
    dragDepth.current = 0;
    try {
      validateUploadMetadata("pdf", file.type, file.size);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "PDF inválido.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    inFlight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setMessage("");
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const animated = new Promise<void>((resolve) => {
      animationDone.current = resolve;
      timeout = setTimeout(resolve, 5000);
    });
    try {
      await upload.mutateAsync({ file, kind: "pdf" });
      await animated;
      setOpen(false);
      onComplete?.();
      toast.add({ title: "Nova versão do PDF enviada.", type: "success" });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar o PDF.",
      );
    } finally {
      clearTimeout(timeout);
      animationDone.current = null;
      inFlight.current = false;
      setBusy(false);
      onBusyChange?.(false);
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
        render={<Button type="button" variant="outline" disabled={disabled} />}
      >
        <IconUpload data-icon="inline-start" /> Enviar nova versão
      </DialogTrigger>
      <DialogContent
        data-lenis-prevent
        showCloseButton={!busy}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain sm:max-w-160"
      >
        <DialogHeader>
          <DialogTitle>Enviar nova versão</DialogTitle>
          <DialogDescription>
            PDF de até 100 MB, sem senha. O envio atualiza a versão deste
            documento.
          </DialogDescription>
        </DialogHeader>
        <section
          aria-label="Envio de nova versão"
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
              setMessage("Selecione apenas um PDF.");
              return;
            }
            void send(event.dataTransfer.files[0]);
          }}
        >
          <div className="size-48">
            <UploadDropAnimation
              phase={busy ? "accepted" : dragging ? "dragging" : "idle"}
              label="Enviar nova versão do PDF"
              onAcceptedAnimationComplete={() => animationDone.current?.()}
            />
          </div>
          <p role="status" className="font-medium">
            {busy
              ? upload.progress < 95
                ? `Enviando ${upload.progress}%`
                : "Verificando PDF…"
              : dragging
                ? "Solte o PDF aqui"
                : "Arraste e solte um PDF para fazer o envio"}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            aria-label="Selecionar PDF"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void send(file);
            }}
          />
          {busy && (
            <Progress
              value={upload.progress}
              aria-label="Progresso do envio"
              className="w-full max-w-sm"
            />
          )}
          <Button
            type="button"
            variant="inverse"
            size="lg"
            className="rounded-full px-5"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy && <Spinner data-icon="inline-start" />}
            {busy ? "Enviando..." : "Selecionar arquivo"}
          </Button>
        </section>
        <p className="text-sm text-muted-foreground">
          São mantidas até três versões. Após a validação, este PDF passa a ser
          a versão atual.
        </p>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
