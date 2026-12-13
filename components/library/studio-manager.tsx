"use client";
import {
  IconChevronDown,
  IconChevronRight,
  IconFileTypePdf,
  IconLayoutGrid,
  IconList,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "@/components/navigation/app-link";
import { Fragment, useEffect, useState } from "react";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { StudioPagination } from "@/components/studio/layout/studio-pagination";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { LibraryItemsSkeleton } from "@/components/loading/page-skeletons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  libraryAssetUrl,
  useLibraryCommand,
  useStudioLibraryCatalog,
} from "@/hooks/queries/use-library";
import type { LibraryCatalog, LibraryFile } from "@/lib/library/contracts";
import { libraryPublicationIssueLabels } from "@/lib/library/publication";
import {
  type LibraryStudioFilters,
  type LibraryView,
  libraryDateGroup,
  libraryFilterParams,
  libraryStudioPageSize,
  libraryVisibility,
  parseLibraryFilters,
  visibilityOptions,
} from "@/lib/library/studio-filters";
import { LibraryVisibilityField } from "./file-status-fields";
import { LibraryListActions } from "./list-actions";
import { LibraryFilters } from "./studio-filters";
import { LibraryUploadDialog } from "./upload-dialog";

function formatDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(value))
    : "Sem data";
}
function formatBytes(bytes: number) {
  return bytes ? `${Math.ceil(bytes / 1024).toLocaleString("pt-BR")} KB` : "—";
}
function Visibility({ file }: { file: LibraryFile }) {
  const value = libraryVisibility(file);
  const pending =
    value === "public" && (!file.active || !!file.publicationIssues?.length);
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge
        variant={
          pending ? "outline" : value === "public" ? "default" : "secondary"
        }
      >
        {pending
          ? "Publicação pendente"
          : visibilityOptions.find((option) => option.value === value)?.label}
      </Badge>
      {pending && (
        <span className="text-xs text-muted-foreground">
          Não aparece na Biblioteca.
        </span>
      )}
    </div>
  );
}
function ListVisibility({ file }: { file: LibraryFile }) {
  const command = useLibraryCommand();
  return (
    <div>
      <LibraryVisibilityField
        file={file}
        compact
        disabled={command.isPending}
        onApply={async (value) => {
          try {
            await command.mutateAsync(value);
            return true;
          } catch {
            return false;
          }
        }}
      />
      {command.error && (
        <p
          role="alert"
          className="max-w-48 whitespace-normal text-xs text-destructive"
        >
          {command.error.message}
        </p>
      )}
    </div>
  );
}
function Cover({ file }: { file: LibraryFile }) {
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
          className="size-12 text-muted-foreground"
          aria-hidden
        />
      )}
    </div>
  );
}
type FileDisplayProps = {
  files: LibraryFile[];
  folders: LibraryCatalog["folders"];
};
function SubcategoryBadges({
  file,
  folders,
}: {
  file: LibraryFile;
  folders: LibraryCatalog["folders"];
}) {
  const ids =
    file.subcategoryIds ??
    (file.subcategoryId === null ? [] : [file.subcategoryId]);
  const subcategories = folders
    .flatMap((folder) => folder.subcategories)
    .filter((sub) => ids.includes(sub.id));
  if (!subcategories.length)
    return (
      <span className="text-xs text-muted-foreground">Sem subcategoria</span>
    );
  return (
    <div className="flex min-w-0 flex-wrap gap-1">
      {subcategories.map((sub) => (
        <Badge
          key={sub.id}
          variant="secondary"
          className="max-w-full"
          title={sub.name}
        >
          <span className="truncate">{sub.name}</span>
        </Badge>
      ))}
    </div>
  );
}
function FileCards({ files, folders }: FileDisplayProps) {
  return (
    <div className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {files.map((file) => (
        <Link
          key={file.id}
          href={`/studio/biblioteca/${file.id}`}
          className="group min-w-0 rounded-xl outline-none hover:ring-2 hover:ring-ring/40 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card className="h-full">
            <CardContent>
              <Cover file={file} />
            </CardContent>
            <CardHeader>
              <CardTitle className="line-clamp-2">{file.title}</CardTitle>
              <SubcategoryBadges file={file} folders={folders} />
            </CardHeader>
            <CardContent className="flex-1">
              <p className="line-clamp-3 text-sm text-muted-foreground">
                {file.description || "Sem descrição."}
              </p>
              {file.privacy === "public" &&
                !file.archived &&
                !!file.publicationIssues?.length && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {file.publicationIssues
                      .map((issue) => libraryPublicationIssueLabels[issue])
                      .join(" ")}
                  </p>
                )}
            </CardContent>
            <CardFooter className="flex flex-wrap justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  {formatDate(file.updatedAt)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {file.version
                    ? `PDF · ${formatBytes(file.bytes)}`
                    : "PDF pendente"}
                </span>
              </div>
              <Visibility file={file} />
            </CardFooter>
          </Card>
        </Link>
      ))}
    </div>
  );
}
function FileList({ files, folders }: FileDisplayProps) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const groups = new Map<string, LibraryFile[]>();
  for (const file of files) {
    const group = libraryDateGroup(file.updatedAt);
    groups.set(group, [...(groups.get(group) ?? []), file]);
  }
  return (
    <Table className="min-w-6xl table-fixed text-left">
      <TableHeader className="[&_th:not(:last-child)]:border-r [&_th]:border-border">
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-[42%] min-w-0 pl-5">Título</TableHead>
          <TableHead className="w-48">Subcategorias</TableHead>
          <TableHead className="w-44">Visibilidade</TableHead>
          <TableHead className="w-40">Data de modificação</TableHead>
          <TableHead className="w-36">Criação</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from(groups, ([group, items]) => (
          <Fragment key={group}>
            <TableRow>
              <TableCell colSpan={5} className="px-3 py-1">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={!collapsed.includes(group)}
                  onClick={() =>
                    setCollapsed((current) =>
                      current.includes(group)
                        ? current.filter((g) => g !== group)
                        : [...current, group],
                    )
                  }
                >
                  {collapsed.includes(group) ? (
                    <IconChevronRight data-icon="inline-start" />
                  ) : (
                    <IconChevronDown data-icon="inline-start" />
                  )}
                  {group}
                </Button>
              </TableCell>
            </TableRow>
            {!collapsed.includes(group) &&
              items.map((file) => (
                <TableRow key={file.id} className="group/content-row h-21">
                  <TableCell className="pl-5">
                    <div className="flex min-w-0 items-start gap-3">
                      <Link
                        href={`/studio/biblioteca/${file.id}`}
                        className="w-28 shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Editar ${file.title}`}
                      >
                        <Cover file={file} />
                      </Link>
                      <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-start gap-1 pt-0.5">
                        <Link
                          href={`/studio/biblioteca/${file.id}`}
                          className="line-clamp-1 text-sm font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                          title={file.title}
                        >
                          {file.title}
                        </Link>
                        <div className="relative h-7 min-w-0">
                          <p className="hidden max-w-lg truncate text-xs leading-7 text-muted-foreground md:block md:group-hover/content-row:invisible md:group-focus-within/content-row:invisible">
                            {file.description || "Sem descrição"}
                          </p>
                          <div className="h-8 md:absolute md:inset-x-0 md:top-0 md:opacity-0 md:group-hover/content-row:opacity-100 md:group-focus-within/content-row:opacity-100">
                            <LibraryListActions file={file} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <SubcategoryBadges file={file} folders={folders} />
                  </TableCell>
                  <TableCell>
                    <ListVisibility file={file} />
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {formatDate(file.modifiedAt ?? file.updatedAt)}
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {formatDate(file.createdAt ?? null)}
                  </TableCell>
                </TableRow>
              ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
export function LibraryStudioManager({
  initial,
  initialFilters,
  initialView,
}: {
  initial: LibraryCatalog;
  initialFilters: LibraryStudioFilters;
  initialView?: LibraryView;
}) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(initial.page);
  const [view, setView] = useState<LibraryView>(initialView ?? "grid");
  useEffect(() => {
    if (initialView) return;
    try {
      if (localStorage.getItem("studio-library-view") === "list") {
        setView("list");
        setPage(1);
      }
    } catch {
      /* Storage is optional. */
    }
  }, [initialView]);
  const query = useStudioLibraryCatalog(
    initial,
    filters,
    page,
    initialFilters,
    view,
    initialView,
  );
  return (
    <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <StudioPageHeader
        title="Biblioteca"
        description="Organize e gerencie os arquivos da academia."
      />
      <LibraryUploadDialog folders={initial.folders} />
      <LibraryFilters
        folders={initial.folders}
        filters={filters}
        pending={query.isFetching}
        onApply={(next) => {
          setFilters(parseLibraryFilters(libraryFilterParams(next)));
          setPage(1);
        }}
      />
      <section
        aria-label="Arquivos da biblioteca"
        aria-busy={query.isFetching}
        className="min-w-0 overflow-hidden rounded-lg border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium">Arquivos</h2>
            <span className="text-xs text-muted-foreground">
              Todos os arquivos, incluindo pendências e arquivados.
            </span>
          </div>
          <ToggleGroup
            variant="outline"
            spacing={0}
            value={[view]}
            aria-label="Exibição dos arquivos"
            onValueChange={(values) => {
              const next = values[0];
              if (next !== "grid" && next !== "list") return;
              setView(next);
              setPage(1);
              try {
                localStorage.setItem("studio-library-view", next);
              } catch {
                /* Storage is optional. */
              }
            }}
          >
            <ToggleGroupItem value="list" aria-label="Exibir em lista">
              <IconList data-icon="inline-start" />
              <span className="hidden sm:inline">Lista</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="grid" aria-label="Exibir em ícones">
              <IconLayoutGrid data-icon="inline-start" />
              <span className="hidden sm:inline">Ícones</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        {query.isPending ? (
          <LibraryItemsSkeleton mode={view} />
        ) : query.error ? (
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível carregar os arquivos.{" "}
              <Button variant="outline" onClick={() => void query.refetch()}>
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        ) : query.data.total === 0 ? (
          <Empty className="min-h-72">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconFileTypePdf />
              </EmptyMedia>
              <EmptyTitle>Nenhum arquivo encontrado</EmptyTitle>
              <EmptyDescription>
                Envie um PDF ou ajuste os filtros para encontrar seus arquivos.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : view === "grid" ? (
          <FileCards files={query.data.files} folders={query.data.folders} />
        ) : (
          <FileList files={query.data.files} folders={query.data.folders} />
        )}
        {query.data && (
          <StudioPagination
            page={query.data.page}
            pageSize={libraryStudioPageSize(view)}
            totalItems={query.data.total}
            disabled={query.isFetching}
            href={(next) =>
              `/studio/biblioteca?${libraryFilterParams(filters, next, view)}`
            }
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}
