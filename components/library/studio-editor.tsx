"use client";
import { IconDownload, IconHistory, IconTrash } from "@tabler/icons-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  libraryAssetUrl,
  useLibraryCommand,
  useLibraryEditor,
} from "@/hooks/queries/use-library";
import type { LibraryAnalyticsReport } from "@/lib/library/analytics-contracts";
import type {
  LibraryCommand,
  LibraryCommentsPage,
  LibraryFolder,
} from "@/lib/library/contracts";
import { libraryEditorSection } from "@/lib/library/editor-navigation";
import {
  libraryVisibility,
  visibilityOptions,
} from "@/lib/library/studio-filters";
import { LibraryAnalyticsPanel } from "./analytics-panel";
import { LibraryCategoriesEditor } from "./categories-editor";
import { LibraryFileDetails } from "./file-details-editor";
import { LibraryStudioComments } from "./studio-comments";
import { LibraryVersionUploadDialog } from "./version-upload-dialog";

export function LibraryStudioEditor({
  id,
  folders,
  initialComments,
  initialCommentsPage,
  initialAnalytics,
  publicAccessControl,
}: {
  id: number;
  publicAccessControl?: React.ReactNode;
  folders: LibraryFolder[];
  initialComments: LibraryCommentsPage;
  initialCommentsPage: number;
  initialAnalytics?: LibraryAnalyticsReport;
}) {
  const query = useLibraryEditor(id);
  const command = useLibraryCommand();
  const [uploading, setUploading] = useState(false);
  const [confirmation, setConfirmation] = useState<LibraryCommand | null>(null);
  const [notice, setNotice] = useState("");
  const section = libraryEditorSection(useSearchParams().get("aba"));
  const tab = section.id;
  const busy = command.isPending || uploading;
  const execute = async (value: LibraryCommand) => {
    setNotice("");
    try {
      await command.mutateAsync(value);
      setNotice("Alterações salvas.");
      setConfirmation(null);
    } catch {
      /* Rendered below. */
    }
  };
  if (query.isPending)
    return (
      <div
        role="status"
        aria-label="Carregando arquivo"
        className="flex flex-col gap-6 p-8"
      >
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  if (!query.data || query.error)
    return (
      <div className="p-8">
        <p role="alert">Não foi possível abrir o arquivo.</p>
        <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
      </div>
    );
  const { file, versions } = query.data;
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div hidden={tab !== "details"}>
        <LibraryFileDetails
          publicAccessControl={publicAccessControl}
          file={file}
          versions={versions}
          coverRevision={query.dataUpdatedAt}
          engagement={query.data.engagement}
          covers={query.data.covers}
        />
      </div>
      {tab === "analytics" && (
        <>
          <header className="border-b px-5 py-5 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
            <StudioPageHeader title={section.title} description={file.title} />
          </header>
          <section className="min-w-0 p-5 sm:p-8 lg:p-10">
            <LibraryAnalyticsPanel id={id} initialData={initialAnalytics} />
          </section>
        </>
      )}
      <div hidden={tab !== "category"}>
        <LibraryCategoriesEditor file={file} folders={folders} />
      </div>
      {tab === "comments" && (
        <LibraryStudioComments
          id={id}
          initialComments={initialComments}
          initialPage={initialCommentsPage}
          title={file.title}
          canReply={!!file.versionId && !file.archived}
        />
      )}
      <div hidden={tab !== "files"}>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b p-5 sm:p-8">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {section.title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Editando: {file.title}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LibraryVersionUploadDialog
              id={id}
              disabled={busy || file.archived}
              onBusyChange={setUploading}
            />
          </div>
        </header>
        <div className="flex min-w-0 flex-col gap-6 p-5 sm:p-8">
          {command.error && (
            <p role="alert" className="text-destructive">
              {command.error.message}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Versão</TableHead>
                  <TableHead>Nome do arquivo</TableHead>
                  <TableHead>Tamanho</TableHead>
                  <TableHead>Data de envio</TableHead>
                  <TableHead>Em uso</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {versions.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Envie o primeiro PDF para criar a v1.
                    </TableCell>
                  </TableRow>
                )}
                {versions.map((version) => (
                  <TableRow key={version.id}>
                    <TableCell className="font-medium">
                      v{version.number}
                    </TableCell>
                    <TableCell
                      className="max-w-80 truncate"
                      title={version.name}
                    >
                      {version.name}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {(version.bytes / 1024 / 1024).toLocaleString("pt-BR", {
                        maximumFractionDigits: 2,
                      })}{" "}
                      MB
                    </TableCell>
                    <TableCell>
                      {new Date(version.createdAt).toLocaleString("pt-BR", {
                        timeZone: "America/Sao_Paulo",
                      })}
                    </TableCell>
                    <TableCell>
                      {version.active ? (
                        <Badge>Em uso</Badge>
                      ) : (
                        <Badge variant="outline">Inativa</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Baixar v${version.number}`}
                          title="Baixar"
                          nativeButton={false}
                          render={
                            <a
                              href={libraryAssetUrl(
                                id,
                                "pdf",
                                true,
                                version.id,
                                true,
                              )}
                            />
                          }
                        >
                          <IconDownload />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Usar v${version.number}`}
                          title="Usar esta versão"
                          disabled={version.active || busy || file.archived}
                          onClick={() =>
                            setConfirmation({
                              action: "restore",
                              id,
                              versionId: version.id,
                              requestId: crypto.randomUUID(),
                            })
                          }
                        >
                          <IconHistory />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Excluir v${version.number}`}
                          className={"text-red-500"}
                          title={
                            version.active
                              ? "Troque a versão em uso antes de excluir"
                              : "Excluir versão"
                          }
                          disabled={version.active || busy || file.archived}
                          onClick={() =>
                            setConfirmation({
                              action: "remove-version",
                              id,
                              versionId: version.id,
                              requestId: crypto.randomUUID(),
                            })
                          }
                        >
                          <IconTrash />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
      <Dialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmation?.action === "remove-version"
                ? "Excluir esta versão?"
                : "Restaurar esta versão?"}
            </DialogTitle>
            <DialogDescription>
              {confirmation?.action === "remove-version"
                ? "A versão será retirada deste histórico e não poderá mais ser selecionada. O PDF será mantido no Supabase."
                : "Esta versão será exibida aos usuários. A capa e os comentários permanecem iguais."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              Cancelar
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                if (confirmation) void execute(confirmation);
              }}
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
