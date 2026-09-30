"use client";

import { IconPhoto } from "@tabler/icons-react";
import Image from "next/image";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

type Props = { src: string; alt: string; className?: string; sizes?: string };

export function LibraryLoadingImage(props: Props) {
  return <LoadingImage key={props.src} {...props} />;
}

function LoadingImage({ src, alt, className, sizes = "320px" }: Props) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  return (
    <>
      {state === "loading" && (
        <span
          role="status"
          aria-label="Carregando imagem"
          className="pointer-events-none absolute inset-0 grid place-items-center"
        >
          <Skeleton className="absolute inset-0 size-full rounded-none" />
          <Spinner className="relative size-5 text-muted-foreground" />
        </span>
      )}
      {state === "error" ? (
        <span
          role="img"
          aria-label="Imagem indisponível"
          className="absolute inset-0 grid place-items-center bg-muted text-muted-foreground"
        >
          <IconPhoto className="size-10" aria-hidden />
        </span>
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          sizes={sizes}
          className={cn(className, state === "loading" && "opacity-0")}
          onLoad={() => setState("ready")}
          onError={() => setState("error")}
        />
      )}
    </>
  );
}
