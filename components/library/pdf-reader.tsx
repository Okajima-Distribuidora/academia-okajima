"use client";
import dynamic from "next/dynamic";
import { PdfReaderLoading } from "./pdf-reader-loading";

const Reader = dynamic(() => import("./pdf-reader-client"), {
  ssr: false,
  loading: () => (
    <div className="overflow-hidden rounded-xl border bg-muted/30 p-4">
      <PdfReaderLoading description="Preparando o leitor de documentos." />
    </div>
  ),
});
export function PdfReader(props: {
  id: number;
  studio?: boolean;
  version?: string;
  guest?: boolean;
}) {
  return (
    <Reader
      key={`${props.id}:${props.studio ? "studio" : "viewer"}:${props.version ?? "current"}`}
      {...props}
    />
  );
}
