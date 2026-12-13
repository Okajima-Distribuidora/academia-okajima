"use client";
import {
  IconAlertCircle,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconRefresh,
  IconZoomIn,
  IconZoomOut,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { libraryAssetUrl, useLibraryAccess } from "@/hooks/queries/use-library";
import { useLibraryReading } from "@/hooks/queries/use-library-reading";
import { PdfReaderLoading } from "./pdf-reader-loading";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function PdfReaderClient({
  id,
  studio = false,
  version,
}: {
  id: number;
  studio?: boolean;
  version?: string;
}) {
  const access = useLibraryAccess(id, studio, version);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(600);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState("");
  const pageKey = `${access.data?.url}:${access.dataUpdatedAt}:${attempt}:${page}:${zoom}:${width}`;
  const busy = access.isPending || access.isFetching;
  const ready =
    pages > 0 && rendered === pageKey && !failed && !access.error && !busy;
  const canDownload = !!access.data && !access.error && !busy;
  useLibraryReading({
    id,
    versionId: version ?? access.data?.versionId,
    studio,
    renderedPage: ready ? page : null,
    container,
  });
  useEffect(() => {
    const target = container.current;
    if (!target) return;
    const observer = new ResizeObserver((entries) =>
      setWidth(Math.max(180, entries[0].contentRect.width - 32)),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const resolvedVersion = version ?? access.data?.versionId;
  const previousVersion = useRef(resolvedVersion);
  useEffect(() => {
    if (previousVersion.current === resolvedVersion) return;
    previousVersion.current = resolvedVersion;
    setPage(1);
    setPages(0);
    setRendered("");
    setFailed(false);
  }, [resolvedVersion]);
  return (
    <section
      aria-label="Leitor de PDF"
      aria-busy={busy || (!access.error && !failed && !ready)}
      className="min-w-0 overflow-hidden rounded-xl border bg-muted/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            disabled={!ready || page <= 1}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Página anterior"
          >
            <IconChevronLeft />
          </Button>
          <span
            className="min-w-24 text-center text-sm tabular-nums"
            aria-live="polite"
          >
            {ready ? `${page} / ${pages}` : "— / —"}
          </span>
          <Button
            variant="ghost"
            size="icon"
            disabled={!ready || page >= pages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Próxima página"
          >
            <IconChevronRight />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            disabled={!ready || zoom <= 0.5}
            onClick={() => setZoom((z) => z - 0.25)}
            aria-label="Diminuir zoom"
          >
            <IconZoomOut />
          </Button>
          <Button variant="ghost" disabled={!ready} onClick={() => setZoom(1)}>
            Ajustar
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={!ready || zoom >= 3}
            onClick={() => setZoom((z) => z + 0.25)}
            aria-label="Aumentar zoom"
          >
            <IconZoomIn />
          </Button>
          <Button
            variant="outline"
            disabled={!canDownload}
            render={
              <a
                href={
                  canDownload
                    ? libraryAssetUrl(
                        id,
                        "pdf",
                        studio,
                        version ?? access.data?.versionId,
                        true,
                      )
                    : undefined
                }
                onClick={(event) => {
                  if (!canDownload) {
                    event.preventDefault();
                    return;
                  }
                  event.currentTarget.href = `${libraryAssetUrl(id, "pdf", studio, version ?? access.data?.versionId, true)}&requestId=${crypto.randomUUID()}`;
                }}
              />
            }
            nativeButton={false}
          >
            <IconDownload data-icon="inline-start" />
            Baixar
          </Button>
        </div>
      </div>
      <div
        ref={container}
        className="max-h-[80vh] min-h-80 overflow-auto p-3 sm:p-4"
        data-lenis-prevent
      >
        {busy ? (
          <PdfReaderLoading description="Obtendo acesso ao documento. Aguarde um instante." />
        ) : access.error || failed ? (
          <div className="mx-auto flex min-h-72 max-w-lg flex-col items-center justify-center gap-4 py-8">
            <Alert>
              <IconAlertCircle aria-hidden="true" />
              <AlertTitle>
                {access.error
                  ? "Arquivo indisponível no momento"
                  : "Não foi possível exibir este PDF"}
              </AlertTitle>
              <AlertDescription>
                {access.error
                  ? access.error.message
                  : "Tente abrir o documento novamente. Você também pode baixar o arquivo para consultar no seu dispositivo."}
              </AlertDescription>
            </Alert>
            <Button
              variant="outline"
              onClick={() => {
                setFailed(false);
                setPages(0);
                setRendered("");
                setAttempt((value) => value + 1);
                void access.refetch();
              }}
              disabled={access.isFetching}
            >
              <IconRefresh data-icon="inline-start" />
              Tentar novamente
            </Button>
          </div>
        ) : (
          access.data && (
            <Document
              suspense={false}
              key={`${access.data.url}:${attempt}`}
              file={access.data.url}
              onLoadSuccess={({ numPages }) => setPages(numPages)}
              onLoadError={() => setFailed(true)}
              onSourceError={() => setFailed(true)}
              onPassword={() => setFailed(true)}
              loading={<PdfReaderLoading />}
            >
              <Page
                suspense={false}
                onRenderSuccess={() => setRendered(pageKey)}
                onRenderError={() => setFailed(true)}
                onLoadError={() => setFailed(true)}
                pageNumber={page}
                width={Math.min(width, 1100) * zoom}
                loading={
                  <PdfReaderLoading
                    title={`Carregando página ${page}…`}
                    description="Preparando o conteúdo desta página."
                  />
                }
              />
            </Document>
          )
        )}
      </div>
    </section>
  );
}
