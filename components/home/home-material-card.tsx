"use client";

import { IconFileDescription, IconFileTypePdf } from "@tabler/icons-react";
import Image from "next/image";
import { useState } from "react";
import { libraryAssetUrl } from "@/hooks/queries/use-library";
import type { LibraryComplementaryMaterial } from "@/lib/library/contracts";
import { libraryFileExtension } from "@/lib/library/file-extension";
import { formatLibraryBytes } from "@/lib/library/format";

export function HomeMaterialCard({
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
      className="home-recent-card"
      aria-label={`Abrir arquivo ${material.title}`}
    >
      <span className="home-recent-thumbnail">
        {material.cover && !failedCover ? (
          <Image
            src={libraryAssetUrl(
              material.id,
              "cover",
              false,
              material.versionId,
            )}
            fill
            unoptimized
            sizes="(max-width: 639px) 94vw, (max-width: 1199px) 20.5rem, 28vw"
            alt=""
            className="home-recent-image object-contain"
            onError={() => setFailedCover(true)}
          />
        ) : (
          <Icon
            className="home-recent-placeholder-icon"
            aria-hidden="true"
            stroke={1.4}
          />
        )}
      </span>
      <span className="home-recent-copy">
        <strong>{material.title}</strong>
        <span className="home-recent-meta">
          {extension?.toUpperCase() ?? "Arquivo"} ·{" "}
          {formatLibraryBytes(material.bytes)}
        </span>
        <span>Material complementar</span>
        <span className="sr-only">Abre em nova aba</span>
      </span>
    </a>
  );
}
