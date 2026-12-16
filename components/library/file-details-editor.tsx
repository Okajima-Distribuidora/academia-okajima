"use client";

import {
  IconArchive,
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconDotsVertical,
  IconDownload,
  IconEye,
  IconMessageCircle,
  IconPhoto,
} from "@tabler/icons-react";
import { Input as AntInput, ConfigProvider } from "antd";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/navigation/app-link";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  type LibraryEditorData,
  libraryAssetUrl,
  useLibraryCommand,
} from "@/hooks/queries/use-library";
import type { LibraryCommand } from "@/lib/library/contracts";
import {
  LibraryVisibilityField,
  LibraryWarningIcons,
} from "./file-status-fields";
import { LibraryLoadingImage } from "./loading-image";
import { ThumbnailActions } from "./thumbnail-actions";
import { LibraryThumbnailDialog } from "./thumbnail-dialog";

export function LibraryFileDetails({
  file,

  coverRevision,

  engagement,
  covers = [],
  publicAccessControl,
}: LibraryEditorData & {
  coverRevision: number;
  publicAccessControl?: React.ReactNode;
}) {
  const [title, setTitle] = useState(file.title);

  const [description, setDescription] = useState(file.description);

  const [archiveOpen, setArchiveOpen] = useState(false);

  const command = useLibraryCommand();

  const busy = command.isPending;

  const dirty = title !== file.title || description !== file.description;

  const href = `/biblioteca/arquivo/${file.id}`;

  const available =
    !file.archived && !!file.versionId && file.subcategoryIds.length > 0;

  async function execute(value: LibraryCommand) {
    try {
      await command.mutateAsync(value);

      setArchiveOpen(false);

      if (value.action === "save") {
        setTitle(value.title.trim());

        setDescription(value.description.trim());
      }

      toast.add({ title: "Alterações salvas.", type: "success" });

      return true;
    } catch {
      return false;
    }
  }

  const cover = file.cover ? (
    <LibraryLoadingImage
      key={coverRevision}
      src={libraryAssetUrl(file.id, "cover", true)}
      alt="Capa atual"
      className="object-contain"
    />
  ) : (
    <IconPhoto className="size-10 text-muted-foreground" aria-hidden />
  );

  return (
    <>
      <form
        className="flex min-w-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();

          if (!busy && dirty && !file.archived)
            void execute({
              action: "save",

              id: file.id,

              title,

              description,

              tags: file.tags,

              subcategoryIds: file.subcategoryIds,
            });
        }}
      >
        <header className="sticky top-15 z-10 flex min-h-24 flex-wrap items-start justify-between gap-4 border-b bg-background px-5 pt-5 pb-4 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              nativeButton={false}
              render={<Link href="/studio/biblioteca" />}
              aria-label="Voltar para biblioteca"
            >
              <IconArrowLeft />
            </Button>
            <StudioPageHeader
              title="Detalhes do arquivo"
              description={`Editando: ${file.title}`}
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!dirty || busy}
              onClick={() => {
                setTitle(file.title);

                setDescription(file.description);
              }}
            >
              Descartar alterações
            </Button>
            <Button
              type="submit"
              variant={dirty ? "default" : "secondary"}
              disabled={!dirty || busy || file.archived}
            >
              {command.isPending && <Spinner />}
              {command.isPending ? "Salvando..." : "Salvar"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    aria-label="Mais opções do arquivo"
                  />
                }
              >
                <IconDotsVertical />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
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
                    Download
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={file.archived}
                    onClick={() => setArchiveOpen(true)}
                  >
                    <IconArchive />
                    Arquivar
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div className="grid min-w-0 flex-1 gap-8 px-5 py-5 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-10 lg:py-10">
          <section className="min-w-0">
            <FieldGroup className="gap-6">
              {command.error && (
                <p role="alert" className="text-sm text-destructive">
                  {command.error.message}
                </p>
              )}
              <Field>
                <FieldLabel htmlFor="library-title">
                  Título (obrigatório)
                </FieldLabel>
                <Input
                  id="library-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={300}
                  required
                  disabled={busy || file.archived}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="library-description">Descrição</FieldLabel>
                <ConfigProvider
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
                  <AntInput.TextArea
                    id="library-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={500}
                    showCount
                    autoSize={{ minRows: 6, maxRows: 12 }}
                    disabled={busy || file.archived}
                    className="upload-description-textarea"
                  />
                </ConfigProvider>
              </Field>
              <section className="flex flex-col gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Miniatura</h2>
                  <p className="text-sm text-muted-foreground">
                    Escolha uma miniatura para seu arquivo
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  {file.cover && !covers.some((c) => c.active) && (
                    <div className="relative grid aspect-video w-64 max-w-full shrink-0 place-items-center overflow-hidden rounded-md border bg-muted">
                      {cover}
                    </div>
                  )}
                  {covers.map((candidate) => (
                    <div
                      key={candidate.id}
                      className="relative w-64 max-w-full"
                    >
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={
                          candidate.active
                            ? "Miniatura principal"
                            : "Definir como principal"
                        }
                        aria-pressed={candidate.active}
                        disabled={busy || file.archived}
                        className="relative aspect-video h-auto w-64 max-w-full overflow-hidden p-0"
                        onClick={() =>
                          void command
                            .mutateAsync({
                              action: "select-cover",
                              id: file.id,
                              uploadId: candidate.id,
                            })
                            .catch(() => {})
                        }
                      >
                        <LibraryLoadingImage
                          src={libraryAssetUrl(
                            file.id,
                            "cover-candidate",
                            true,
                            candidate.id,
                          )}
                          alt="Miniatura do arquivo"
                          className="object-cover object-top"
                        />
                        {candidate.active && (
                          <span className="absolute right-2 bottom-2 rounded bg-primary px-2 py-1 text-xs text-primary-foreground">
                            Principal
                          </span>
                        )}
                      </Button>
                      <ThumbnailActions
                        disabled={busy || file.archived}
                        onRemove={() =>
                          command.mutate({
                            action: "remove-cover",
                            id: file.id,
                            uploadId: candidate.id,
                          })
                        }
                      />
                    </div>
                  ))}
                  <LibraryThumbnailDialog
                    id={file.id}
                    disabled={busy || file.archived}
                  />
                </div>
              </section>
            </FieldGroup>
          </section>
          <aside className="flex min-w-0 flex-col gap-5">
            <section className="overflow-hidden rounded-lg border bg-card">
              <div className="relative grid aspect-video place-items-center bg-muted">
                {cover}
              </div>
              <div className="flex flex-col gap-4 p-4">
                <InfoBlock
                  label="Link do arquivo"
                  value={available ? href : "Indisponível sem categoria ou PDF"}
                  href={available ? href : undefined}
                />
                <div
                  className="grid grid-cols-3 gap-3 text-sm"
                  role="group"
                  aria-label="Indicadores do arquivo"
                >
                  {[
                    {
                      label: "Downloads solicitados",
                      value: engagement?.downloads ?? 0,
                      icon: IconDownload,
                    },
                    {
                      label: "Aberturas",
                      value: engagement?.views ?? 0,
                      icon: IconEye,
                    },
                    {
                      label: "Comentários",
                      value: engagement?.comments ?? 0,
                      icon: IconMessageCircle,
                    },
                  ].map(({ label, value, icon: Icon }) => (
                    <div
                      key={label}
                      title={label}
                      className="flex min-w-0 items-center gap-2 rounded-md bg-muted/60 px-2 py-2"
                    >
                      <Icon
                        aria-hidden="true"
                        stroke={1.7}
                        className="shrink-0 text-muted-foreground"
                      />
                      <p className="truncate font-semibold">
                        <span className="sr-only">{label}: </span>
                        {value.toLocaleString("pt-BR")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <LibraryVisibilityField
              file={file}
              disabled={busy}
              onApply={execute}
            />
            {publicAccessControl}
            <section className="rounded-lg border p-4">
              <p className="text-sm font-semibold text-muted-foreground">
                Avisos
              </p>
              <div className="mt-3">
                <LibraryWarningIcons file={file} />
              </div>
            </section>
          </aside>
        </div>
      </form>
      <Dialog
        open={archiveOpen}
        onOpenChange={(open) => {
          if (!busy) setArchiveOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Arquivar este documento?</DialogTitle>
            <DialogDescription>
              O documento deixará de aparecer na Biblioteca. Seus arquivos e
              comentários serão preservados.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setArchiveOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                void execute({
                  action: "archive",

                  id: file.id,

                  requestId: crypto.randomUUID(),
                })
              }
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function InfoBlock({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href?: string;
}) {
  const [absoluteHref, setAbsoluteHref] = useState<string>();
  useEffect(() => {
    setAbsoluteHref(
      href ? new URL(href, window.location.origin).href : undefined,
    );
  }, [href]);
  const displayValue = href ? (absoluteHref ?? value) : value;
  const [copied, setCopied] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );
  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="mt-1 flex min-w-0 items-center gap-2">
        {href ? (
          <Link
            href={href}
            className="min-w-0 text-sm font-medium break-all hover:text-info hover:underline"
            title={displayValue}
          >
            {displayValue}
          </Link>
        ) : (
          <p className="truncate text-sm font-medium">{value}</p>
        )}
        {href ? (
          <Tooltip open={copied || tooltipOpen} onOpenChange={setTooltipOpen}>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant={copied ? "success" : "ghost"}
                  size="icon-sm"
                  className="shrink-0"
                  aria-label="Copiar link do arquivo"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        new URL(href, window.location.origin).href,
                      );
                      setCopied(true);
                      if (copiedTimer.current)
                        clearTimeout(copiedTimer.current);
                      copiedTimer.current = setTimeout(() => {
                        setCopied(false);
                        setTooltipOpen(false);
                      }, 3000);
                    } catch {
                      toast.add({
                        title: "Não foi possível copiar o link.",
                        type: "error",
                      });
                    }
                  }}
                />
              }
            >
              {copied ? (
                <IconCheck aria-hidden="true" />
              ) : (
                <IconCopy aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>
              {copied ? "Copiado!" : "Copiar link do arquivo"}
            </TooltipContent>
            <span role="status" className="sr-only">
              {copied ? "Copiado!" : ""}
            </span>
          </Tooltip>
        ) : null}
      </div>
    </div>
  );
}
