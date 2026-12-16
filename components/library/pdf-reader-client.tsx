"use client";
import {
  IconAlertCircle,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconMaximize,
  IconMinimize,
  IconRefresh,
  IconZoomIn,
  IconZoomOut,
} from "@tabler/icons-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { libraryAssetUrl, useLibraryAccess } from "@/hooks/queries/use-library";
import { useLibraryReading } from "@/hooks/queries/use-library-reading";
import { preloadAdjacentPdfPages } from "@/lib/library/pdf-page-preload";
import { cn } from "@/lib/utils";
import { PdfContinuousPages, scrollToPdfPage } from "./pdf-continuous-pages";
import { PdfReaderLoading } from "./pdf-reader-loading";
import { PdfReadingModeSwitch } from "./pdf-reading-mode-switch";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function PdfReaderClient({
  id,
  studio = false,
  version,
  guest = false,
}: {
  id: number;
  studio?: boolean;
  version?: string;
  guest?: boolean;
}) {
  const access = useLibraryAccess(id, studio, version);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(600);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [rendered, setRendered] = useState("");
  const [continuous, setContinuous] = useState(false);
  const [continuousRendered, setContinuousRendered] = useState("");
  const modeId = useId();
  const documentKey = `${access.data?.url}:${attempt}`;
  const [loadedDocument, setLoadedDocument] = useState<{
    key: string;
    pdf: pdfjs.PDFDocumentProxy;
  } | null>(null);
  const renderWidth = Math.min(width, 1100) * zoom;
  const pageKey = `${access.data?.url}:${attempt}:${page}:${renderWidth}`;
  const busy = access.isPending || access.isFetching;
  const documentReady = pages > 0 && !failed && !access.error && !busy;
  const ready =
    documentReady &&
    (continuous ? continuousRendered === pageKey : rendered === pageKey);
  const canDownload = !!access.data && !access.error && !busy;
  const onContinuousPageRendered = useCallback(
    (number: number | null) => {
      setContinuousRendered(
        number === null ? "" : `${documentKey}:${number}:${renderWidth}`,
      );
    },
    [documentKey, renderWidth],
  );
  const onPdfError = useCallback(() => setFailed(true), []);
  function changePage(number: number) {
    const next = Math.max(1, Math.min(pages, number));
    setPage(next);
    if (container.current) {
      if (continuous) scrollToPdfPage(container.current, next);
      else container.current.scrollTop = 0;
    }
  }
  useEffect(() => {
    if (!ready || loadedDocument?.key !== documentKey) return;
    let cancelled = false;
    const preload = () => {
      void preloadAdjacentPdfPages(loadedDocument.pdf, page, () => cancelled);
    };
    const idle = "requestIdleCallback" in window;
    const handle = idle
      ? window.requestIdleCallback(preload)
      : window.setTimeout(preload, 100);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [documentKey, loadedDocument, page, ready]);
  useLibraryReading({
    enabled: !guest,
    id,
    versionId: version ?? access.data?.versionId,
    studio,
    renderedPage: ready ? page : null,
    container,
  });
  useEffect(() => {
    setFullscreenSupported(
      !!document.fullscreenEnabled && !!reader.current?.requestFullscreen,
    );
    const updateFullscreen = () =>
      setFullscreen(document.fullscreenElement === reader.current);
    const exitOnEscape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        document.fullscreenElement === reader.current
      ) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
    document.addEventListener("fullscreenchange", updateFullscreen);
    document.addEventListener("keydown", exitOnEscape);
    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreen);
      document.removeEventListener("keydown", exitOnEscape);
    };
  }, []);
  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === reader.current) {
        await document.exitFullscreen();
      } else {
        await reader.current?.requestFullscreen();
      }
    } catch {
      setFullscreenError(true);
    }
  }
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
      ref={reader}
      aria-label="Leitor de PDF"
      aria-busy={busy || (!access.error && !failed && !ready)}
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border bg-background text-foreground",
        fullscreen && "flex h-dvh flex-col rounded-none border-0",
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-background px-3 py-3 text-foreground sm:px-5">
        <div
          role="group"
          aria-label="Navegação do documento"
          className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1"
        >
          {!continuous && (
            <Button
              variant="ghost"
              size="icon"
              disabled={!documentReady || page <= 1}
              onClick={() => changePage(page - 1)}
              aria-label="Página anterior"
            >
              <IconChevronLeft />
            </Button>
          )}
          <span
            className="inline-flex h-9 min-w-32 items-center justify-center px-3 text-center text-sm tabular-nums"
            aria-live="polite"
          >
            {documentReady
              ? `Página ${page} de ${pages}`
              : access.error || failed
                ? "Páginas indisponíveis"
                : "Carregando páginas…"}
          </span>
          {!continuous && (
            <Button
              variant="ghost"
              size="icon"
              disabled={!documentReady || page >= pages}
              onClick={() => changePage(page + 1)}
              aria-label="Próxima página"
            >
              <IconChevronRight />
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Field orientation="horizontal" className="w-auto gap-3">
            <FieldLabel htmlFor={modeId}>Leitura:</FieldLabel>
            <PdfReadingModeSwitch
              id={modeId}
              continuous={continuous}
              onContinuousChange={(value) => {
                setContinuous(value);
                setContinuousRendered("");
                setRendered("");
                if (!value && container.current)
                  container.current.scrollTop = 0;
              }}
            />
          </Field>
          <div
            role="group"
            aria-label="Zoom do documento"
            className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1"
          >
            <Button
              variant="ghost"
              size="icon"
              disabled={!documentReady || zoom <= 0.5}
              onClick={() => setZoom((z) => z - 0.25)}
              aria-label="Diminuir zoom"
            >
              <IconZoomOut />
            </Button>
            <Button
              variant="ghost"
              disabled={!documentReady}
              onClick={() => setZoom(1)}
            >
              Ajustar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={!documentReady || zoom >= 3}
              onClick={() => setZoom((z) => z + 0.25)}
              aria-label="Aumentar zoom"
            >
              <IconZoomIn />
            </Button>
          </div>
          {fullscreenSupported && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => void toggleFullscreen()}
              aria-pressed={fullscreen}
            >
              {fullscreen ? (
                <IconMinimize data-icon="inline-start" aria-hidden="true" />
              ) : (
                <IconMaximize data-icon="inline-start" aria-hidden="true" />
              )}
              {fullscreen ? "Sair da tela inteira" : "Tela inteira"}
            </Button>
          )}
          <Button
            variant="default"
            size="lg"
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
      {fullscreenError && (
        <Alert className="m-3 w-auto">
          <IconAlertCircle aria-hidden="true" />
          <AlertDescription>
            Não foi possível alterar o modo de tela inteira. Tente novamente.
          </AlertDescription>
        </Alert>
      )}
      <div className={cn("relative", fullscreen && "min-h-0 flex-1")}>
        <div
          ref={container}
          className={cn(
            "h-[80dvh] min-h-80 overflow-auto bg-muted p-3 [scrollbar-gutter:stable] sm:p-6",
            fullscreen && "h-full min-h-0 sm:p-8",
          )}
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
                className={cn("mx-auto w-fit", !continuous && "shadow-md")}
                suspense={false}
                key={documentKey}
                file={access.data.url}
                onLoadSuccess={(pdf) => {
                  setPages(pdf.numPages);
                  setLoadedDocument({ key: documentKey, pdf });
                }}
                onLoadError={() => setFailed(true)}
                onSourceError={() => setFailed(true)}
                onPassword={() => setFailed(true)}
                loading={<PdfReaderLoading />}
              >
                {continuous ? (
                  pages > 0 && (
                    <PdfContinuousPages
                      key={`${documentKey}:${renderWidth}`}
                      pages={pages}
                      width={renderWidth}
                      initialPage={page}
                      root={container}
                      onPageChange={setPage}
                      onRenderedPage={onContinuousPageRendered}
                      onError={onPdfError}
                    />
                  )
                ) : (
                  <Page
                    key={pageKey}
                    suspense={false}
                    onRenderSuccess={() => setRendered(pageKey)}
                    onRenderError={() => setFailed(true)}
                    onLoadError={() => setFailed(true)}
                    pageNumber={page}
                    width={renderWidth}
                    loading={
                      <PdfReaderLoading
                        title={`Carregando página ${page}…`}
                        description="Preparando o conteúdo desta página."
                      />
                    }
                  />
                )}
              </Document>
            )
          )}
        </div>
        {!continuous && (
          <>
            <Button
              variant="outline"
              size="icon-lg"
              className="absolute inset-y-0 left-2 my-auto rounded-full shadow-md transition-colors active:not-aria-[haspopup]:translate-y-0 active:bg-primary active:text-primary-foreground sm:left-4"
              disabled={!documentReady || page <= 1}
              onClick={() => changePage(page - 1)}
              aria-label="Página anterior (lateral)"
              title="Página anterior"
            >
              <IconChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon-lg"
              className="absolute inset-y-0 right-2 my-auto rounded-full shadow-md transition-colors active:not-aria-[haspopup]:translate-y-0 active:bg-primary active:text-primary-foreground sm:right-4"
              disabled={!documentReady || page >= pages}
              onClick={() => changePage(page + 1)}
              aria-label="Próxima página (lateral)"
              title="Próxima página"
            >
              <IconChevronRight aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
