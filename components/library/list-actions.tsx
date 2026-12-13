"use client";
import {
  IconChartBar,
  IconCopy,
  IconDotsVertical,
  IconDownload,
  IconMessageCircle,
  IconPencil,
  IconPlayerPlay,
  IconTrash,
} from "@tabler/icons-react";
import Link from "@/components/navigation/app-link";
import { useState } from "react";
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
  libraryAssetUrl,
  useLibraryCommand,
} from "@/hooks/queries/use-library";
import type { LibraryFile } from "@/lib/library/contracts";
export function LibraryListActions({ file }: { file: LibraryFile }) {
  const [panel, setPanel] = useState<"delete" | null>(null);
  const [message, setMessage] = useState("");
  const command = useLibraryCommand();
  const base = `/studio/biblioteca/${file.id}`;
  async function change(action: "delete" | "publish" | "unpublish") {
    setMessage("");
    try {
      await command.mutateAsync({
        action,
        id: file.id,
        requestId: crypto.randomUUID(),
      });
      setPanel(null);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Não foi possível concluir.",
      );
    }
  }
  return (
    <>
      <div
        role="group"
        className="flex items-center gap-1"
        aria-label={`Ações de ${file.title}`}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Editar ${file.title}`}
          title="Detalhes"
          nativeButton={false}
          render={<Link href={base} />}
        >
          <IconPencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Ver análises de ${file.title}`}
          title="Análises"
          nativeButton={false}
          render={<Link href={`${base}?aba=analises`} />}
        >
          <IconChartBar />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Ver comentários de ${file.title}`}
          title="Comentários"
          nativeButton={false}
          render={<Link href={`${base}?aba=comentarios`} />}
        >
          <IconMessageCircle />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Visualizar ${file.title}`}
          title="Ver página do arquivo"
          disabled={!file.versionId || file.archived}
          nativeButton={false}
          render={<Link href={`/biblioteca/arquivo/${file.id}`} />}
        >
          <IconPlayerPlay />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Excluir ${file.title}`}
          title="Excluir arquivo"
          disabled={command.isPending}
          onClick={() => {
            setMessage("");
            setPanel("delete");
          }}
        >
          <IconTrash />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Mais ações para ${file.title}`}
              />
            }
          >
            <IconDotsVertical />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuGroup>
              <DropdownMenuItem
                disabled={!file.versionId}
                render={
                  <a
                    href={libraryAssetUrl(
                      file.id,
                      "pdf",
                      true,
                      undefined,
                      true,
                    )}
                  />
                }
              >
                <IconDownload />
                Baixar PDF
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!file.versionId || file.archived}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(
                      `${location.origin}/biblioteca/arquivo/${file.id}`,
                    )
                    .then(() => setMessage("Link copiado."))
                    .catch(() => setMessage("Não foi possível copiar o link."));
                }}
              >
                <IconCopy />
                Copiar link
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={file.archived || command.isPending}
                onClick={() =>
                  void change(file.active ? "unpublish" : "publish")
                }
              >
                {file.active ? "Tornar não listado" : "Tornar público"}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={<Link href={`${base}?aba=categoria`} />}
              >
                Categorias
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {message && (
        <p role="status" className="max-w-80 whitespace-normal text-xs">
          {message}
        </p>
      )}
      <Dialog
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open && !command.isPending) setPanel(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir arquivo?</DialogTitle>
            <DialogDescription>
              O arquivo “{file.title}” será excluído da Biblioteca e do Studio.
              Os PDFs e miniaturas serão mantidos no Supabase. Esta ação não
              pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          {message && (
            <p role="alert" className="text-sm text-destructive">
              {message}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={command.isPending}
              onClick={() => setPanel(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={command.isPending}
              onClick={() => void change("delete")}
            >
              {command.isPending ? "Excluindo…" : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
