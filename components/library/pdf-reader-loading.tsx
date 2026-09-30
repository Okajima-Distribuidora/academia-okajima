import { Spinner } from "@/components/ui/spinner";

export function PdfReaderLoading({
  title = "Abrindo PDF…",
  description = "Estamos preparando o documento para leitura.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex min-h-72 w-full flex-col items-center justify-center gap-4 px-6 py-10 text-center"
    >
      <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
        <Spinner
          className="size-7 text-primary motion-reduce:animate-none"
          role="presentation"
          aria-hidden="true"
          aria-label={undefined}
        />
      </div>
      <div className="flex max-w-sm flex-col gap-1.5">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
