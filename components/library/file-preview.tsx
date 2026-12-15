"use client";

import {
  IconFile,
  IconFileTypeCsv,
  IconFileTypeDoc,
  IconFileTypeJpg,
  IconFileTypePdf,
  IconFileTypePng,
  IconFileTypePpt,
  IconFileTypeTxt,
  IconFileTypeXls,
  IconFileTypeZip,
  IconPhoto,
} from "@tabler/icons-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { libraryAssetUrl } from "@/hooks/queries/use-library";
import type { LibraryFile } from "@/lib/library/contracts";
import { libraryFileExtension } from "@/lib/library/file-extension";
import { cn } from "@/lib/utils";

const PdfPreview = dynamic(() => import("./file-pdf-preview"), {
  ssr: false,
  loading: () => (
    <Skeleton className="absolute inset-0 size-full rounded-none" />
  ),
});

const icons = {
  pdf: IconFileTypePdf,
  doc: IconFileTypeDoc,
  docx: IconFileTypeDoc,
  xls: IconFileTypeXls,
  xlsx: IconFileTypeXls,
  csv: IconFileTypeCsv,
  ppt: IconFileTypePpt,
  pptx: IconFileTypePpt,
  jpg: IconFileTypeJpg,
  jpeg: IconFileTypeJpg,
  png: IconFileTypePng,
  webp: IconPhoto,
  gif: IconPhoto,
  zip: IconFileTypeZip,
  txt: IconFileTypeTxt,
};

class PreviewBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function LibraryFilePreview({
  file,
  expanded = false,
}: {
  file: LibraryFile;
  expanded?: boolean;
}) {
  return (
    <FilePreview
      key={`${file.id}:${file.versionId}:${file.cover}:${file.modifiedAt ?? file.updatedAt}`}
      file={file}
      expanded={expanded}
    />
  );
}

function FilePreview({
  file,
  expanded,
}: {
  file: LibraryFile;
  expanded: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const fail = useCallback(() => setFailed(true), []);
  const markReady = useCallback(() => setReady(true), []);
  const extension = libraryFileExtension(file.fileName, file.mime);
  const Icon =
    extension && Object.hasOwn(icons, extension)
      ? icons[extension as keyof typeof icons]
      : IconFile;
  const fallback = (
    <Icon
      className={cn("text-muted-foreground", expanded ? "size-20" : "size-12")}
      aria-hidden="true"
    />
  );

  useEffect(() => {
    const target = container.current;
    if (!target) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const pdf =
    !!file.versionId &&
    (extension === "pdf" || file.mime === "application/pdf");
  const image =
    !!file.versionId && /^(jpg|jpeg|png|webp|gif)$/.test(extension ?? "");
  useEffect(() => {
    if (!visible || ready || failed || !(file.cover || pdf || image)) return;
    const timer = window.setTimeout(fail, 12_000);
    return () => window.clearTimeout(timer);
  }, [visible, ready, failed, file.cover, pdf, image, fail]);
  return (
    <div
      ref={container}
      className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-muted"
    >
      <PreviewBoundary fallback={fallback}>
        {failed ? (
          fallback
        ) : file.cover || image ? (
          <Image
            unoptimized
            src={libraryAssetUrl(
              file.id,
              file.cover ? "cover" : "pdf",
              true,
              file.versionId ?? undefined,
            )}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 320px"
            className="object-cover object-top"
            onError={fail}
            onLoad={markReady}
          />
        ) : pdf && visible ? (
          <PdfPreview
            src={libraryAssetUrl(
              file.id,
              "pdf",
              true,
              file.versionId ?? undefined,
            )}
            onError={fail}
            onReady={markReady}
          />
        ) : (
          fallback
        )}
      </PreviewBoundary>
    </div>
  );
}
