"use client";

import { Switch } from "@base-ui/react/switch";

export function PdfReadingModeSwitch({
  id,
  continuous,
  onContinuousChange,
}: {
  id: string;
  continuous: boolean;
  onContinuousChange: (value: boolean) => void;
}) {
  return (
    <Switch.Root
      id={id}
      aria-label="Leitura por página"
      checked={!continuous}
      onCheckedChange={(checked) => onContinuousChange(!checked)}
      className="group/reading-mode relative inline-grid h-10 w-48 shrink-0 grid-cols-2 items-center rounded-lg border bg-muted p-1 text-center text-sm font-medium text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Switch.Thumb className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-md bg-primary shadow-sm transition-[translate] duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] group-focus-visible/reading-mode:transition-none motion-reduce:transition-none data-checked:translate-x-full" />
      <span className="pointer-events-none relative px-3 transition-colors duration-200 ease-out group-focus-visible/reading-mode:transition-none group-data-unchecked/reading-mode:text-primary-foreground">
        Contínua
      </span>
      <span className="pointer-events-none relative px-3 transition-colors duration-200 ease-out group-focus-visible/reading-mode:transition-none group-data-checked/reading-mode:text-primary-foreground">
        Página
      </span>
    </Switch.Root>
  );
}
