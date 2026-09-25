"use client";

import { IconCategoryMinus, IconFileDescription } from "@tabler/icons-react";

import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  type StudioVideoWarning,
  type StudioVideoWarningLevel,
  studioVideoWarningLevels,
} from "@/lib/studio/content/warnings";
import { cn } from "@/lib/utils";

const warningLevelStyles = {
  warning: "border-warning/40 bg-warning/10 text-warning hover:bg-warning/20",
  urgent:
    "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20",
} satisfies Record<StudioVideoWarningLevel, string>;

const warningDetails = {
  "missing-category": {
    title: "Sem categoria",
    description:
      "Este vídeo ainda não está vinculado a uma subcategoria, sem essa configuração o vídeo ainda não será listado na academia.",
    icon: IconCategoryMinus,
  },
  "missing-description": {
    title: "Sem descrição",
    description: "Adicione uma descrição para contextualizar este vídeo.",
    icon: IconFileDescription,
  },
} as const;

export function VideoWarningIcons({
  warnings,
}: {
  warnings: StudioVideoWarning[];
}) {
  if (warnings.length === 0) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Avisos do vídeo"
    >
      {warnings.map((warning) => {
        const details = warningDetails[warning];
        const Icon = details.icon;

        return (
          <HoverCard key={warning}>
            <HoverCardTrigger
              delay={100}
              closeDelay={150}
              render={
                <button
                  type="button"
                  className={cn(
                    "grid size-7 place-items-center rounded-full border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    warningLevelStyles[studioVideoWarningLevels[warning]],
                  )}
                  aria-label={details.title}
                />
              }
            >
              <Icon stroke={1.8} size={22} />
            </HoverCardTrigger>
            <HoverCardContent
              align="start"
              side="top"
              className="flex flex-col gap-1.5"
            >
              <p className="font-semibold">{details.title}</p>
              <p className="text-muted-foreground">{details.description}</p>
            </HoverCardContent>
          </HoverCard>
        );
      })}
    </div>
  );
}
