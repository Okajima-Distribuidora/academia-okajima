"use client";
import {
  IconFileTypePdf,
  IconFolder,
  IconLayoutGrid,
  IconList,
  IconSearch,
} from "@tabler/icons-react";
import { Input as AntInput, AutoComplete, ConfigProvider } from "antd";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { useEffect, useId, useState, useTransition } from "react";
import { StudioPagination } from "@/components/studio/layout/studio-pagination";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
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
import { libraryPageSize } from "@/lib/library/studio-filters";
import { LibraryLoadingImage } from "./loading-image";

function FileCover({ file }: { file: LibraryFile }) {
  return (
    <div className="relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-muted">
      {file.cover ? (
        <LibraryLoadingImage
          src={libraryAssetUrl(file.id, "cover")}
          alt=""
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
const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      })
    : "—";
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
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const inputId = useId();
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
  const allFolders = sub
    ? []
    : category
      ? category.subcategories.map((s) => ({
          ...s,
          href: `/biblioteca?category=${category.id}&subcategory=${s.id}`,
        }))
      : catalog.folders.map((c) => ({
          ...c,
          href: `/biblioteca?category=${c.id}`,
        }));
  const folders = allFolders.filter((folder) =>
    folder.name
      .toLocaleLowerCase("pt-BR")
      .includes(title.trim().toLocaleLowerCase("pt-BR")),
  );
  const suggestions = [
    ...new Set(
      sub
        ? catalog.files.map((file) => file.title)
        : allFolders.map((folder) => folder.name),
    ),
  ]
    .filter((name) =>
      name
        .toLocaleLowerCase("pt-BR")
        .includes(title.toLocaleLowerCase("pt-BR")),
    )
    .slice(0, 10);
  const params = new URLSearchParams();
  if (categoryId) params.set("category", String(categoryId));
  if (subcategoryId) params.set("subcategory", String(subcategoryId));
  if (query) params.set("q", query);
  const search = (value: string) => {
    setTitle(value);
    if (!sub) return;
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    startTransition(() => router.push(`/biblioteca?${next}`));
  };
  const heading = sub ? "Arquivos" : category ? "Subcategorias" : "Categorias";
  const empty = sub ? !catalog.files.length : !folders.length;
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="library-page flex min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8"
    >
      <nav
        aria-label="Caminho da Biblioteca"
        className="flex flex-wrap gap-2 text-sm text-muted-foreground"
      >
        <Link href="/biblioteca">Biblioteca</Link>
        {category && (
          <>
            <span>/</span>
            <Link href={`/biblioteca?category=${category.id}`}>
              {category.name}
            </Link>
          </>
        )}
        {sub && (
          <>
            <span>/</span>
            <span aria-current="page">{sub.name}</span>
          </>
        )}
      </nav>
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {sub?.name ?? category?.name ?? "Biblioteca"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {sub
            ? "Consulte os arquivos desta subcategoria."
            : category
              ? "Selecione uma subcategoria para consultar seus arquivos."
              : "Selecione uma categoria para explorar a Biblioteca."}
        </p>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          search(title);
        }}
        className="flex items-end gap-3"
        aria-busy={pending}
      >
        <Field className="min-w-0 flex-1">
          <FieldLabel htmlFor={inputId}>Título</FieldLabel>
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
                controlHeight: 32,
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
                  optionActiveBg: "var(--accent)",
                  optionSelectedBg: "var(--accent)",
                  optionSelectedColor: "var(--accent-foreground)",
                },
              },
            }}
          >
            <AutoComplete
              className="w-full"
              value={title}
              options={suggestions.map((value) => ({ value }))}
              onChange={setTitle}
              onSelect={search}
              defaultActiveFirstOption={false}
              popupRender={(menu) => <div data-lenis-prevent>{menu}</div>}
            >
              <AntInput
                id={inputId}
                placeholder="Título contém..."
                maxLength={200}
                autoComplete="off"
                allowClear
                onClear={() => search("")}
              />
            </AutoComplete>
          </ConfigProvider>
        </Field>
        <Button type="submit" variant="outline" disabled={pending}>
          <IconSearch data-icon="inline-start" />
          Buscar
        </Button>
      </form>
      <section
        aria-label={heading}
        aria-busy={pending}
        className="min-w-0 overflow-hidden rounded-lg border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium">{heading}</h2>
            <span className="text-xs text-muted-foreground">
              {sub
                ? `${catalog.total} arquivos`
                : `${folders.length} ${heading.toLocaleLowerCase("pt-BR")}`}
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
        {empty ? (
          <Empty className="min-h-64">
            <EmptyHeader>
              <EmptyTitle>
                {sub ? "Nenhum arquivo encontrado" : "Nenhuma pasta encontrada"}
              </EmptyTitle>
              <EmptyDescription>
                {title
                  ? "Tente outro título."
                  : sub
                    ? "Os arquivos públicos desta subcategoria aparecerão aqui."
                    : "As pastas ativas aparecerão aqui."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : mode === "grid" ? (
          <div className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {sub
              ? catalog.files.map((file) => (
                  <Link
                    key={file.id}
                    href={`/biblioteca/arquivo/${file.id}`}
                    className="min-w-0 rounded-xl outline-none hover:ring-2 hover:ring-ring/40 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Card className="h-full">
                      <CardContent>
                        <FileCover file={file} />
                      </CardContent>
                      <CardHeader>
                        <CardTitle className="line-clamp-2">
                          {file.title}
                        </CardTitle>
                        <CardDescription>
                          {date(file.updatedAt)} ·{" "}
                          {(file.bytes / 1024 / 1024).toFixed(1)} MB
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  </Link>
                ))
              : folders.map((folder) => (
                  <Link
                    key={folder.id}
                    href={folder.href}
                    className="min-w-0 rounded-xl outline-none hover:ring-2 hover:ring-ring/40 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Card className="h-full">
                      <CardContent className="grid aspect-video place-items-center">
                        <IconFolder
                          className="size-16 text-primary"
                          aria-hidden
                        />
                      </CardContent>
                      <CardHeader>
                        <CardTitle className="line-clamp-2">
                          {folder.name}
                        </CardTitle>
                        <CardDescription>
                          {folder.count}{" "}
                          {folder.count === 1 ? "arquivo" : "arquivos"}
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  </Link>
                ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Título</TableHead>
                {sub ? (
                  <>
                    <TableHead>Data de modificação</TableHead>
                    <TableHead className="pr-5 text-right">Tamanho</TableHead>
                  </>
                ) : (
                  <TableHead className="pr-5 text-right">Arquivos</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sub
                ? catalog.files.map((file) => (
                    <TableRow key={file.id}>
                      <TableCell className="pl-5">
                        <Link
                          href={`/biblioteca/arquivo/${file.id}`}
                          className="flex items-center gap-3 hover:underline focus-visible:underline"
                        >
                          <span className="w-28 shrink-0">
                            <FileCover file={file} />
                          </span>
                          <span className="max-w-lg truncate font-semibold">
                            {file.title}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell>{date(file.updatedAt)}</TableCell>
                      <TableCell className="pr-5 text-right">
                        {(file.bytes / 1024 / 1024).toFixed(1)} MB
                      </TableCell>
                    </TableRow>
                  ))
                : folders.map((folder) => (
                    <TableRow key={folder.id}>
                      <TableCell className="pl-5">
                        <Link
                          href={folder.href}
                          className="flex items-center gap-3 py-3 hover:underline focus-visible:underline"
                        >
                          <IconFolder
                            className="size-6 shrink-0 text-primary"
                            aria-hidden
                          />
                          <span className="font-semibold">{folder.name}</span>
                        </Link>
                      </TableCell>
                      <TableCell className="pr-5 text-right tabular-nums">
                        {folder.count}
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
