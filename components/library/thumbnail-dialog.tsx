"use client";
import { IconPhotoPlus } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useLibraryUpload } from "@/hooks/queries/use-library";
import { prepareLibraryThumbnail } from "@/lib/library/image-thumbnail";
import {
  LIBRARY_COVER_TYPES,
  validateUploadMetadata,
} from "@/lib/library/rules";
import { cn } from "@/lib/utils";
export function LibraryThumbnailDialog({
  id = 0,
  disabled = false,
  onSelect,
  onProcessingChange,
}: {
  id?: number;
  disabled?: boolean;
  onSelect?: (file: File) => void;
  onProcessingChange?: (value: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const upload = useLibraryUpload(id);
  async function select(files: FileList | null) {
    if (!files || disabled || inFlight.current) return;
    inFlight.current = true;
    setProcessing(true);
    onProcessingChange?.(true);
    setMessage("");
    try {
      for (const file of Array.from(files))
        validateUploadMetadata("cover", file.type, file.size);
      for (const file of Array.from(files)) {
        const prepared = await prepareLibraryThumbnail(file);
        if (onSelect) onSelect(prepared);
        else await upload.mutateAsync({ file: prepared, kind: "cover" });
      }
      if (!onSelect)
        toast.add({ title: "Miniaturas adicionadas.", type: "success" });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Falha ao enviar imagem.",
      );
    } finally {
      inFlight.current = false;
      setProcessing(false);
      onProcessingChange?.(false);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <div className="flex max-w-full flex-col gap-2">
      <input
        ref={input}
        type="file"
        multiple
        accept={LIBRARY_COVER_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label="Imagem da miniatura"
        disabled={disabled || processing || upload.isPending}
        onChange={(e) => void select(e.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        disabled={disabled || processing || upload.isPending}
        className={cn(
          "aspect-video h-auto w-64 max-w-full shrink-0 flex-col gap-2 border-dashed",
          dragging && "border-primary bg-primary/10",
        )}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !processing && !upload.isPending) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void select(e.dataTransfer.files);
        }}
      >
        {processing || upload.isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <IconPhotoPlus data-icon="inline-start" />
        )}
        {upload.isPending
          ? "Enviando imagens…"
          : processing
            ? "Preparando imagem…"
            : "Enviar imagem"}
      </Button>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
