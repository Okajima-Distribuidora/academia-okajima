"use client";
import {
  IconChevronDown,
  IconChevronRight,
  IconFileTypePdf,
  IconLayoutGrid,
  IconList,
} from "@tabler/icons-react";
import { Fragment, useEffect, useState } from "react";
import { LibraryItemsSkeleton } from "@/components/loading/page-skeletons";
import Link from "@/components/navigation/app-link";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { StudioPagination } from "@/components/studio/layout/studio-pagination";
import { StudioFileUploadButton } from "@/components/studio/uploads/file-upload-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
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
  useLibraryCommand,
  useStudioLibraryCatalog,
} from "@/hooks/queries/use-library";
import type { LibraryCatalog, LibraryFile } from "@/lib/library/contracts";
import { libraryFileExtension } from "@/lib/library/file-extension";
import { formatLibraryBytes } from "@/lib/library/format";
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
import { LibraryFilePreview } from "./file-preview";
import { LibraryVisibilityField } from "./file-status-fields";
import { LibraryListActions } from "./list-actions";
import { LibraryFilters } from "./studio-filters";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function FileDate({ value }: { value: string | null }) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime()))
    return <span className="text-muted-foreground">Sem data</span>;
  return (
    <time
      dateTime={date.toISOString()}
      className="flex flex-col gap-1 whitespace-nowrap tabular-nums"
    >
      <span>{dateFormatter.format(date)}</span>
      <span className="text-xs text-muted-foreground">
        {timeFormatter.format(date)}
      </span>
    </time>
  );
}
function Visibility({ file }: { file: LibraryFile }) {
  const value = libraryVisibility(file);
  const pending =
    value === "public" && (!file.active || !!file.publicationIssues?.length);
  return (
    <Badge
      variant={
        pending ? "outline" : value === "public" ? "default" : "secondary"
      }
    >
      {pending
        ? "Publicação pendente"
        : visibilityOptions.find((option) => option.value === value)?.label}
    </Badge>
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
function Cover({
  file,
  expanded = false,
}: {
  file: LibraryFile;
  expanded?: boolean;
}) {
  return <LibraryFilePreview file={file} expanded={expanded} />;
}
function FileMetadata({ file }: { file: LibraryFile }) {
  return (
    <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {file.version
        ? `${libraryFileExtension(file.fileName, file.mime)?.toUpperCase() ?? "Arquivo"} · ${formatLibraryBytes(file.bytes)}`
        : "Arquivo pendente"}
    </span>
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
        <Card key={file.id} className="min-w-0 pt-0">
          <Link
            href={`/studio/biblioteca/${file.id}`}
            aria-label={`Editar ${file.title}`}
            className="block outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&>div]:rounded-none"
          >
            <Cover file={file} expanded />
          </Link>
          <CardHeader className="gap-2">
            <CardTitle className="line-clamp-2" title={file.title}>
              <Link
                href={`/studio/biblioteca/${file.id}`}
                className="break-words outline-none hover:text-primary focus-visible:underline"
              >
                {file.title}
              </Link>
            </CardTitle>
            <CardAction>
              <LibraryListActions file={file} />
            </CardAction>
            <div className="col-span-full">
              <SubcategoryBadges file={file} folders={folders} />
            </div>
          </CardHeader>
          <CardFooter className="mt-auto flex-wrap justify-between gap-2">
            <FileMetadata file={file} />
            <Visibility file={file} />
          </CardFooter>
        </Card>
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
    <Table className="min-w-5xl table-fixed text-left">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="min-w-0 pl-5">Arquivo</TableHead>
          <TableHead className="w-44 px-4">Subcategorias</TableHead>
          <TableHead className="w-48 px-4">Visibilidade</TableHead>
          <TableHead className="w-32 px-4">Modificação</TableHead>
          <TableHead className="w-32 px-4">Criação</TableHead>
          <TableHead className="w-14 pr-5">
            <span className="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from(groups, ([group, items]) => (
          <Fragment key={group}>
            <TableRow>
              <TableCell colSpan={6} className="bg-muted/30 px-3 py-1">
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
                <TableRow key={file.id}>
                  <TableCell className="py-4 pr-4 pl-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <Link
                        href={`/studio/biblioteca/${file.id}`}
                        className="w-24 shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Editar ${file.title}`}
                      >
                        <Cover file={file} />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <Link
                          href={`/studio/biblioteca/${file.id}`}
                          className="line-clamp-2 whitespace-normal break-words text-sm font-semibold hover:text-primary focus-visible:underline focus-visible:outline-none"
                          title={file.title}
                        >
                          {file.title}
                        </Link>
                        <FileMetadata file={file} />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 whitespace-normal">
                    <SubcategoryBadges file={file} folders={folders} />
                  </TableCell>
                  <TableCell className="px-4 whitespace-normal">
                    <ListVisibility file={file} />
                  </TableCell>
                  <TableCell className="px-4">
                    <FileDate value={file.modifiedAt ?? file.updatedAt} />
                  </TableCell>
                  <TableCell className="px-4">
                    <FileDate value={file.createdAt ?? null} />
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <div className="flex justify-end">
                      <LibraryListActions file={file} />
                    </div>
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
        actions={<StudioFileUploadButton />}
      />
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
