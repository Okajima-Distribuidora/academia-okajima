"use client";
import {
  IconBooks,
  IconChevronRight,
  IconFileTypePdf,
  IconFolder,
  IconFolderFilled,
  IconLayoutGrid,
  IconList,
  IconSearch,
} from "@tabler/icons-react";
import { Input as AntInput, AutoComplete, ConfigProvider } from "antd";
import { useEffect, useId, useState, useTransition } from "react";
import { LibraryItemsSkeleton } from "@/components/loading/page-skeletons";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { StudioPagination } from "@/components/studio/layout/studio-pagination";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { libraryAssetUrl } from "@/hooks/queries/use-library";
import type { LibraryCatalog, LibraryFile } from "@/lib/library/contracts";
import { formatLibraryBytes } from "@/lib/library/format";
import { libraryPageSize } from "@/lib/library/studio-filters";
import { cn } from "@/lib/utils";
import { LibraryLoadingImage } from "./loading-image";

function FileCover({ file }: { file: LibraryFile }) {
  return (
    <div className="relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-muted">
      {file.cover ? (
        <LibraryLoadingImage
          src={libraryAssetUrl(file.id, "cover")}
          alt=""
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
          className="object-cover object-top"
        />
      ) : (
        <IconFileTypePdf
          className="size-10 text-muted-foreground"
          aria-hidden
        />
      )}
    </div>
  );
}
const date = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      })
    : "—";
const countLabel = (count: number, singular: string, plural: string) =>
  `${count.toLocaleString("pt-BR")} ${count === 1 ? singular : plural}`;
const itemLinkClass =
  "group min-w-0 rounded-xl outline-none hover:ring-2 hover:ring-ring/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
export function LibraryExplorer({
  catalog,
  categoryId,
  subcategoryId,
  query = "",
}: {
  catalog: LibraryCatalog;
  categoryId?: number;
  subcategoryId?: number;
  query?: string;
}) {
  const [mode, setMode] = useState<"list" | "grid">("grid");
  const [title, setTitle] = useState(query);
  const [folderQuery, setFolderQuery] = useState(query);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const inputId = useId();
  const searchHintId = `${inputId}-hint`;
  useEffect(() => {
    try {
      if (localStorage.getItem("library-view") === "list") setMode("list");
    } catch {
      /* Optional preference. */
    }
  }, []);
  const category = catalog.folders.find((c) =>
    categoryId
      ? c.id === categoryId
      : c.subcategories.some((s) => s.id === subcategoryId),
  );
  const sub = category?.subcategories.find((s) => s.id === subcategoryId);
  const allFolders = (
    sub
      ? []
      : category
        ? category.subcategories.map((s) => ({
            ...s,
            href: `/biblioteca?category=${category.id}&subcategory=${s.id}`,
          }))
        : catalog.folders.map((c) => ({
            ...c,
            href: `/biblioteca?category=${c.id}`,
          }))
  ).filter((folder) => folder.count > 0);
  const folders = allFolders.filter((folder) =>
    folder.name
      .toLocaleLowerCase("pt-BR")
      .includes(folderQuery.trim().toLocaleLowerCase("pt-BR")),
  );
  const suggestionQuery = title.trim().toLocaleLowerCase("pt-BR");
  const suggestions = (
    sub
      ? catalog.files.map((file) => ({
          key: `file-${file.id}`,
          value: file.title,
          description: `PDF · ${formatLibraryBytes(file.bytes)}`,
        }))
      : allFolders.map((folder) => ({
          key: `folder-${folder.id}`,
          value: folder.name,
          description: `${countLabel(folder.count, "arquivo", "arquivos")} · ${formatLibraryBytes(folder.bytes ?? 0)}`,
        }))
  )
    .filter(
      (option) =>
        suggestionQuery.length > 0 &&
        option.value.toLocaleLowerCase("pt-BR").includes(suggestionQuery),
    )
    .slice(0, 10);
  const params = new URLSearchParams();
  if (categoryId) params.set("category", String(categoryId));
  if (subcategoryId) params.set("subcategory", String(subcategoryId));
  if (query) params.set("q", query);
  const search = (value: string) => {
    setTitle(value);
    if (!sub) {
      setFolderQuery(value.trim());
      return;
    }
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    startTransition(() => router.push(`/biblioteca?${next}`));
  };
  const heading = sub ? "Arquivos" : category ? "Subcategorias" : "Categorias";
  const empty = sub ? !catalog.files.length : !folders.length;
  const searchLabel = sub
    ? "Buscar arquivo"
    : category
      ? "Buscar subcategoria"
      : "Buscar categoria";
  const appliedQuery = sub ? query.trim() : folderQuery.trim();
  const totalLabel = sub
    ? countLabel(catalog.total, "arquivo", "arquivos")
    : category
      ? countLabel(folders.length, "subcategoria", "subcategorias")
      : countLabel(folders.length, "categoria", "categorias");
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="mx-auto flex w-full min-w-0 max-w-[1600px] flex-col gap-6 p-4 sm:p-6 lg:gap-8 lg:p-8"
    >
      <nav
        aria-label="Caminho da Biblioteca"
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground [&_a]:rounded-sm [&_a]:outline-none [&_a]:hover:text-primary [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-ring"
      >
        <Link href="/biblioteca" aria-current={!category ? "page" : undefined}>
          Biblioteca
        </Link>
        {category && (
          <>
            <IconChevronRight className="size-3.5 shrink-0" aria-hidden />
            <Link
              href={`/biblioteca?category=${category.id}`}
              aria-current={!sub ? "page" : undefined}
            >
              {category.name}
            </Link>
          </>
        )}
        {sub && (
          <>
            <IconChevronRight className="size-3.5 shrink-0" aria-hidden />
            <span aria-current="page">{sub.name}</span>
          </>
        )}
      </nav>
      <header className="flex items-start gap-4">
        <div
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:size-14"
          aria-hidden
        >
          <IconBooks className="size-6 sm:size-7" stroke={1.6} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {sub?.name ?? category?.name ?? "Biblioteca"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {sub
              ? "Consulte os arquivos desta subcategoria."
              : category
                ? "Selecione uma subcategoria para consultar seus arquivos."
                : "Materiais e documentos para continuar aprendendo. Explore por categoria."}
          </p>
        </div>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) search(title);
        }}
        role="search"
        aria-label={searchLabel}
        className="rounded-xl border bg-card p-4 sm:p-5"
        aria-busy={pending}
      >
        <FieldGroup className="gap-4">
          <Field className="min-w-0 flex-1">
            <FieldLabel htmlFor={inputId}>{searchLabel}</FieldLabel>
            <ConfigProvider
              theme={{
                token: {
                  colorBgContainer: "var(--background)",
                  colorBgElevated: "var(--popover)",
                  colorText: "var(--foreground)",
                  colorTextPlaceholder: "var(--muted-foreground)",
                  colorBorder: "var(--input)",
                  colorPrimary: "var(--primary)",
                  borderRadius: 8,
                  controlHeight: 36,
                  fontFamily: "inherit",
                },
                components: {
                  Input: {
                    hoverBorderColor: "var(--ring)",
                    activeBorderColor: "var(--ring)",
                    activeShadow:
                      "0 0 0 3px color-mix(in srgb, var(--ring) 50%, transparent)",
                  },
                  Select: {
                    optionActiveBg:
                      "color-mix(in srgb, var(--primary) 10%, var(--popover))",
                    optionSelectedBg:
                      "color-mix(in srgb, var(--primary) 10%, var(--popover))",
                    optionSelectedColor: "var(--foreground)",
                    optionPadding: "10px 12px",
                    optionHeight: 64,
                  },
                },
              }}
            >
              <AutoComplete
                className="w-full"
                value={title}
                options={suggestions.map((option) => ({
                  key: option.key,
                  value: option.value,
                  label: (
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        {sub ? (
                          <IconFileTypePdf className="size-5" aria-hidden />
                        ) : (
                          <IconFolder className="size-5" aria-hidden />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="whitespace-normal break-words text-sm font-medium text-foreground">
                          {option.value}
                        </span>
                        <span className="whitespace-normal break-words text-xs text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </div>
                  ),
                }))}
                classNames={{
                  popup: {
                    root: "rounded-xl! border border-border p-1.5! shadow-lg",
                    listItem:
                      "rounded-lg! border-l-2 border-transparent [&.ant-select-item-option-active]:border-primary",
                  },
                }}
                virtual={false}
                onChange={setTitle}
                defaultActiveFirstOption={false}
                popupRender={(menu) => <div data-lenis-prevent>{menu}</div>}
              >
                <AntInput
                  id={inputId}
                  aria-describedby={sub ? searchHintId : undefined}
                  placeholder={
                    sub
                      ? "Buscar por título do arquivo"
                      : category
                        ? "Buscar por nome da subcategoria"
                        : "Buscar por nome da categoria"
                  }
                  prefix={
                    <IconSearch
                      className="size-4 text-muted-foreground"
                      aria-hidden
                    />
                  }
                  maxLength={200}
                  autoComplete="off"
                  allowClear
                />
              </AutoComplete>
            </ConfigProvider>
            {sub && (
              <FieldDescription id={searchHintId}>
                {`A busca considera os títulos dos arquivos de ${sub.name}.`}
              </FieldDescription>
            )}
          </Field>
          <Button
            type="submit"
            size="lg"
            className="min-w-24 self-end"
            disabled={pending}
          >
            {pending ? (
              <Spinner aria-hidden data-icon="inline-start" />
            ) : (
              <IconSearch aria-hidden data-icon="inline-start" />
            )}
            Buscar
          </Button>
        </FieldGroup>
      </form>
      <section
        aria-label={heading}
        aria-busy={pending}
        className="min-w-0 overflow-hidden rounded-xl border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium">{heading}</h2>
            <span
              className="text-xs text-muted-foreground"
              role="status"
              aria-atomic="true"
            >
              {pending ? "Buscando arquivos…" : totalLabel}
            </span>
          </div>
          <ToggleGroup
            variant="outline"
            spacing={0}
            value={[mode]}
            aria-label="Exibição dos itens"
            onValueChange={(values) => {
              const value = values[0];
              if (value !== "list" && value !== "grid") return;
              setMode(value);
              try {
                localStorage.setItem("library-view", value);
              } catch {
                /* Optional preference. */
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
        {pending ? (
          <LibraryItemsSkeleton mode={mode} />
        ) : empty ? (
          <Empty className="min-h-64">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                {appliedQuery ? (
                  <IconSearch aria-hidden />
                ) : (
                  <IconFolder aria-hidden />
                )}
              </EmptyMedia>
              <EmptyTitle>
                {sub ? "Nenhum arquivo encontrado" : "Nenhuma pasta encontrada"}
              </EmptyTitle>
              <EmptyDescription>
                {appliedQuery
                  ? sub
                    ? "Tente outro título ou deixe o campo vazio e clique em Buscar para ver todos os arquivos desta subcategoria."
                    : "Tente outro nome ou deixe o campo vazio e clique em Buscar para ver todas as pastas."
                  : sub
                    ? "Ainda não há arquivos disponíveis nesta subcategoria. Explore as outras pastas da biblioteca."
                    : "As categorias e subcategorias disponíveis aparecerão aqui."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : mode === "grid" ? (
          <div
            className={cn(
              "grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3",
              sub && "xl:grid-cols-4 2xl:grid-cols-5",
            )}
          >
            {sub
              ? catalog.files.map((file) => (
                  <Link
                    key={file.id}
                    href={`/biblioteca/arquivo/${file.id}`}
                    className={itemLinkClass}
                  >
                    <Card className="h-full">
                      <CardContent>
                        <FileCover file={file} />
                      </CardContent>
                      <CardHeader>
                        <CardTitle
                          className="min-h-11 line-clamp-2"
                          title={file.title}
                        >
                          {file.title}
                        </CardTitle>
                        <CardDescription>
                          PDF · {formatLibraryBytes(file.bytes)}
                        </CardDescription>
                      </CardHeader>
                      <CardFooter className="mt-auto justify-between gap-3 text-xs">
                        <span className="text-muted-foreground">
                          Modificado em
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {date(file.modifiedAt ?? file.updatedAt)}
                        </span>
                      </CardFooter>
                    </Card>
                  </Link>
                ))
              : folders.map((folder) => (
                  <Link
                    key={folder.id}
                    href={folder.href}
                    className={itemLinkClass}
                  >
                    <Card className="h-full">
                      <CardHeader className="min-h-14 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                        <IconFolderFilled
                          className="row-span-2 row-start-1 size-11 self-center text-primary"
                          aria-hidden
                        />
                        <CardTitle
                          className="col-start-2 min-w-0 line-clamp-2 self-end"
                          title={folder.name}
                        >
                          {folder.name}
                        </CardTitle>
                        <CardDescription className="col-start-2">
                          Pasta de arquivos
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <dl className="grid grid-cols-2 gap-4">
                          <div className="flex min-w-0 flex-col gap-1">
                            <dt className="text-xs text-muted-foreground">
                              Arquivos
                            </dt>
                            <dd className="font-medium tabular-nums">
                              {folder.count.toLocaleString("pt-BR")}
                            </dd>
                          </div>
                          <div className="flex min-w-0 flex-col gap-1">
                            <dt className="text-xs text-muted-foreground">
                              Tamanho total
                            </dt>
                            <dd className="font-medium tabular-nums">
                              {formatLibraryBytes(folder.bytes ?? 0)}
                            </dd>
                          </div>
                        </dl>
                      </CardContent>
                      <CardFooter className="mt-auto justify-between gap-3 text-xs">
                        <span className="text-muted-foreground">
                          Modificado em
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {date(folder.modifiedAt)}
                        </span>
                      </CardFooter>
                    </Card>
                  </Link>
                ))}
          </div>
        ) : (
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Título</TableHead>
                <TableHead className="hidden w-36 lg:table-cell">
                  Modificado em
                </TableHead>
                <TableHead className="hidden w-36 lg:table-cell">
                  Tipo
                </TableHead>
                {!sub && (
                  <TableHead className="hidden w-24 text-right lg:table-cell">
                    Arquivos
                  </TableHead>
                )}
                <TableHead className="hidden w-28 pr-5 text-right lg:table-cell">
                  Tamanho
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sub
                ? catalog.files.map((file) => (
                    <TableRow key={file.id}>
                      <TableCell className="pl-5">
                        <Link
                          href={`/biblioteca/arquivo/${file.id}`}
                          className="flex min-w-0 items-center gap-3 rounded-sm py-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="w-20 shrink-0 sm:w-28">
                            <FileCover file={file} />
                          </span>
                          <span className="flex min-w-0 flex-col gap-1">
                            <span
                              className="line-clamp-2 whitespace-normal font-semibold"
                              title={file.title}
                            >
                              {file.title}
                            </span>
                            <span className="whitespace-normal text-xs text-muted-foreground lg:hidden">
                              PDF · {formatLibraryBytes(file.bytes)}
                            </span>
                            <span className="whitespace-normal text-xs text-muted-foreground lg:hidden">
                              Modificado em{" "}
                              {date(file.modifiedAt ?? file.updatedAt)}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {date(file.modifiedAt ?? file.updatedAt)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        PDF
                      </TableCell>
                      <TableCell className="hidden pr-5 text-right tabular-nums lg:table-cell">
                        {formatLibraryBytes(file.bytes)}
                      </TableCell>
                    </TableRow>
                  ))
                : folders.map((folder) => (
                    <TableRow key={folder.id}>
                      <TableCell className="pl-5">
                        <Link
                          href={folder.href}
                          className="flex items-center gap-3 rounded-sm py-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <IconFolder
                            className="size-6 shrink-0 text-primary"
                            aria-hidden
                          />
                          <span className="flex min-w-0 flex-col gap-1">
                            <span className="whitespace-normal break-words font-semibold">
                              {folder.name}
                            </span>
                            <span className="whitespace-normal text-xs text-muted-foreground lg:hidden">
                              Pasta de arquivos
                            </span>
                            <span className="whitespace-normal text-xs text-muted-foreground lg:hidden">
                              {countLabel(folder.count, "arquivo", "arquivos")}{" "}
                              · {formatLibraryBytes(folder.bytes ?? 0)}
                            </span>
                            <span className="whitespace-normal text-xs text-muted-foreground lg:hidden">
                              Modificado em {date(folder.modifiedAt)}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {date(folder.modifiedAt)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        Pasta de arquivos
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums lg:table-cell">
                        {folder.count.toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell className="hidden pr-5 text-right tabular-nums lg:table-cell">
                        {formatLibraryBytes(folder.bytes ?? 0)}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        )}
        {sub && (
          <StudioPagination
            page={catalog.page}
            pageSize={libraryPageSize}
            totalItems={catalog.total}
            disabled={pending}
            href={(page) => {
              const next = new URLSearchParams(params);
              next.set("page", String(page));
              return `/biblioteca?${next}`;
            }}
          />
        )}
      </section>
    </main>
  );
}
