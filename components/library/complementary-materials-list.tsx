"use client";

import {
  IconExternalLink,
  IconFileDescription,
  IconFileTypePdf,
} from "@tabler/icons-react";
import Image from "next/image";
import { useState } from "react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { libraryAssetUrl } from "@/hooks/queries/use-library";
import type { LibraryComplementaryMaterial } from "@/lib/library/contracts";
import { libraryFileExtension } from "@/lib/library/file-extension";
import { formatLibraryBytes } from "@/lib/library/format";
import { cn } from "@/lib/utils";

function MaterialItem({
  material,
}: {
  material: LibraryComplementaryMaterial;
}) {
  const [failedCover, setFailedCover] = useState(false);
  const extension = libraryFileExtension(material.fileName, material.mime);
  const Icon = extension === "pdf" ? IconFileTypePdf : IconFileDescription;
  return (
    <a
      href={`/biblioteca/arquivo/${material.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex min-w-0 items-start gap-3 rounded-xl border bg-card p-3 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        <Icon
          className="size-8 text-muted-foreground"
          stroke={1.5}
          aria-hidden="true"
        />
        {material.cover && !failedCover && (
          <Image
            src={libraryAssetUrl(
              material.id,
              "cover",
              false,
              material.versionId,
            )}
            fill
            unoptimized
            sizes="96px"
            alt=""
            className="object-contain"
            onError={() => setFailedCover(true)}
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="line-clamp-2 break-words font-semibold group-hover:text-primary">
          {material.title}
        </span>
        <span className="text-xs text-muted-foreground">
          {extension?.toUpperCase() ?? "Arquivo"} ·{" "}
          {formatLibraryBytes(material.bytes)}
        </span>
        <span className="sr-only">Abre em nova aba</span>
      </span>
      <IconExternalLink
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </a>
  );
}

export function ComplementaryMaterialsList({
  materials,
  layout = "list",
}: {
  materials: LibraryComplementaryMaterial[];
  layout?: "list" | "grid";
}) {
  if (!materials.length)
    return (
      <Empty className="min-h-52 flex-none py-8">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFileDescription aria-hidden="true" stroke={1.6} />
          </EmptyMedia>
          <EmptyTitle>Sem materiais complementares</EmptyTitle>
          <EmptyDescription>
            Os materiais publicados nesta categoria ou subcategoria aparecerão
            aqui.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return (
    <ul
      className={cn(
        "gap-3",
        layout === "grid"
          ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 [&>li>a]:h-full"
          : "flex flex-col",
      )}
    >
      {materials.map((material) => (
        <li key={material.id}>
          <MaterialItem material={material} />
        </li>
      ))}
    </ul>
  );
}
