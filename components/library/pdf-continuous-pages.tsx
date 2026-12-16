"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Page } from "react-pdf";
import { mostVisiblePdfPage } from "@/lib/library/pdf-visible-page";
import { PdfReaderLoading } from "./pdf-reader-loading";

function ContinuousPage({
  number,
  width,
  root,
  initial,
  onRendered,
  onFailure,
}: {
  number: number;
  width: number;
  root: RefObject<HTMLDivElement | null>;
  initial: boolean;
  onRendered: (page: number, ready: boolean) => void;
  onFailure: (page: number) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(initial);
  const [ratio, setRatio] = useState(Math.SQRT2);
  useEffect(() => {
    if (!element.current || !root.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setNearby(entry.isIntersecting);
        if (!entry.isIntersecting) onRendered(number, false);
      },
      { root: root.current, rootMargin: "1000px 0px" },
    );
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [number, onRendered, root]);
  return (
    <div
      ref={element}
      role="group"
      data-reader-page={number}
      aria-label={`Página ${number}`}
      className="relative bg-background shadow-md"
      style={{ width, minHeight: width * ratio }}
    >
      {nearby && (
        <Page
          suspense={false}
          pageNumber={number}
          width={width}
          onLoadSuccess={(pdfPage) => {
            const viewport = pdfPage.getViewport({ scale: 1 });
            setRatio(viewport.height / viewport.width);
          }}
          onRenderSuccess={() => onRendered(number, true)}
          onRenderError={() => onFailure(number)}
          onLoadError={() => onFailure(number)}
          loading={<PdfReaderLoading title={`Carregando página ${number}…`} />}
        />
      )}
    </div>
  );
}

export function scrollToPdfPage(root: HTMLDivElement, page: number) {
  const element = root.querySelector<HTMLElement>(
    `[data-reader-page="${page}"]`,
  );
  if (!element) return;
  const padding = Number.parseFloat(getComputedStyle(root).paddingTop) || 0;
  root.scrollTo({
    top:
      root.scrollTop +
      element.getBoundingClientRect().top -
      root.getBoundingClientRect().top -
      padding,
    behavior: "instant",
  });
}

export function PdfContinuousPages({
  pages,
  width,
  initialPage,
  root,
  onPageChange,
  onRenderedPage,
  onError,
}: {
  pages: number;
  width: number;
  initialPage: number;
  root: RefObject<HTMLDivElement | null>;
  onPageChange: (page: number) => void;
  onRenderedPage: (page: number | null) => void;
  onError: () => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const startingPage = useRef(initialPage);
  const activePage = useRef(initialPage);
  const renderedPages = useRef(new Set<number>());
  const failedPages = useRef(new Set<number>());
  const onRendered = useCallback(
    (page: number, ready: boolean) => {
      if (ready) renderedPages.current.add(page);
      else renderedPages.current.delete(page);
      if (activePage.current === page) onRenderedPage(ready ? page : null);
    },
    [onRenderedPage],
  );
  const onFailure = useCallback(
    (page: number) => {
      failedPages.current.add(page);
      if (activePage.current === page) onError();
    },
    [onError],
  );

  useEffect(() => {
    const target = root.current;
    if (!target || !list.current) return;
    const visible = new Set<HTMLElement>();
    let frame = 0;
    function update() {
      frame = 0;
      if (!target) return;
      const bounds = target.getBoundingClientRect();
      const best = mostVisiblePdfPage(
        {
          top: Math.max(bounds.top, 0),
          bottom: Math.min(bounds.bottom, window.innerHeight),
          left: Math.max(bounds.left, 0),
          right: Math.min(bounds.right, window.innerWidth),
        },
        [...visible].map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            page: Number(element.dataset.readerPage),
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
          };
        }),
      );
      if (best === null) {
        onRenderedPage(null);
        return;
      }
      activePage.current = best;
      onPageChange(best);
      onRenderedPage(renderedPages.current.has(best) ? best : null);
      if (failedPages.current.has(best)) onError();
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const element = entry.target as HTMLElement;
          if (entry.isIntersecting) visible.add(element);
          else visible.delete(element);
        }
        schedule();
      },
      { root: target, threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
    );
    for (const element of list.current.querySelectorAll<HTMLElement>(
      "[data-reader-page]",
    ))
      observer.observe(element);
    scrollToPdfPage(target, startingPage.current);
    target.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", schedule, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      target.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [root, onPageChange, onRenderedPage, onError]);

  return (
    <div ref={list} className="flex flex-col gap-6">
      {Array.from({ length: pages }, (_, index) => (
        <ContinuousPage
          key={index + 1}
          number={index + 1}
          width={width}
          root={root}
          initial={index + 1 === startingPage.current}
          onRendered={onRendered}
          onFailure={onFailure}
        />
      ))}
    </div>
  );
}
