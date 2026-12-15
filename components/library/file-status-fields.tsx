"use client";

import {
  IconArchive,
  IconCategoryMinus,
  IconChevronDown,
  IconFileDescription,
  IconFileTypePdf,
  IconLink,
  IconLock,
  IconPhoto,
  IconWorld,
} from "@tabler/icons-react";
import { useId, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import type { LibraryEditorData } from "@/hooks/queries/use-library";
import type { LibraryCommand } from "@/lib/library/contracts";
import { libraryPublicationIssueLabels } from "@/lib/library/publication";
import {
  libraryVisibility,
  visibilityOptions,
} from "@/lib/library/studio-filters";
import { cn } from "@/lib/utils";

export function LibraryVisibilityField({
  file,
  disabled,
  onApply,
  compact = false,
}: {
  file: Pick<
    LibraryEditorData["file"],
    "id" | "active" | "archived" | "privacy" | "publicationIssues"
  >;
  compact?: boolean;
  disabled: boolean;
  onApply: (command: LibraryCommand) => Promise<boolean>;
}) {
  const controlId = useId();
  const [open, setOpen] = useState(false);
  const current = file.privacy ?? (file.active ? "public" : "unlisted");
  const publicationPending =
    !file.archived &&
    current === "public" &&
    (!file.active || !!file.publicationIssues?.length);
  const [draft, setDraft] = useState<string>(current);
  const label = publicationPending
    ? "Público · pendente"
    : visibilityOptions.find(
        (option) => option.value === libraryVisibility(file),
      )!.label;
  const VisibilityIcon = file.archived
    ? IconArchive
    : current === "public"
      ? IconWorld
      : current === "unlisted"
        ? IconLink
        : IconLock;
  return (
    <div>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (disabled) return;
          if (next) setDraft(current);
          setOpen(next);
        }}
      >
        <PopoverTrigger
          aria-label="Alterar visibilidade do arquivo"
          render={
            <Button
              type="button"
              disabled={disabled || file.archived}
              variant="outline"
              size="lg"
              className={
                compact
                  ? "h-auto min-h-9 w-full justify-between gap-2 px-3 py-2"
                  : "h-auto min-h-16 w-full justify-between px-4 py-3"
              }
            />
          }
        >
          {compact ? (
            <>
              <VisibilityIcon data-icon="inline-start" aria-hidden />
              <span className="flex-1 whitespace-normal text-left">
                {label}
              </span>
            </>
          ) : (
            <>
              <span className="flex min-w-0 flex-col gap-1 text-left">
                {!compact && (
                  <span className="text-xs text-muted-foreground">
                    Visibilidade
                  </span>
                )}
                <span className="flex items-center gap-2">
                  <VisibilityIcon aria-hidden />
                  {label}
                </span>
              </span>
            </>
          )}
          <IconChevronDown data-icon="inline-end" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="bottom"
          sideOffset={6}
          className="w-96 max-w-[calc(100vw-2rem)] gap-4 p-4"
        >
          <PopoverHeader className="sr-only">
            <PopoverTitle>Visibilidade do arquivo</PopoverTitle>
            <PopoverDescription>
              Público aparece na Biblioteca. Privado abre por link após login.
              Não listado fica restrito aos administradores.
            </PopoverDescription>
          </PopoverHeader>
          <FieldSet className="rounded-lg border p-4">
            <FieldLegend>Salvar ou publicar</FieldLegend>
            <RadioGroup
              disabled={disabled}
              value={draft}
              onValueChange={setDraft}
              className="gap-4"
            >
              {[
                { value: "private", label: "Privado" },
                { value: "unlisted", label: "Não listado" },
                { value: "public", label: "Público" },
              ].map((option) => (
                <Field key={option.value} orientation="horizontal">
                  <RadioGroupItem
                    value={option.value}
                    id={`${controlId}-${option.value}`}
                  />
                  <FieldLabel htmlFor={`${controlId}-${option.value}`}>
                    {option.label}
                  </FieldLabel>
                </Field>
              ))}
            </RadioGroup>
          </FieldSet>
          <Separator />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={disabled || draft === current}
              onClick={async () => {
                if (disabled || draft === current) return;
                const ok = await onApply({
                  action: "visibility",
                  privacy:
                    draft === "public"
                      ? "public"
                      : draft === "unlisted"
                        ? "unlisted"
                        : "private",
                  id: file.id,
                  requestId: crypto.randomUUID(),
                });
                if (ok) setOpen(false);
              }}
            >
              {disabled && <Spinner data-icon="inline-start" />}
              {disabled ? "Aplicando..." : "Aplicar"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {publicationPending &&
        (compact ? (
          <p className="mt-1.5 max-w-48 text-xs text-muted-foreground">
            Não aparece na Biblioteca. Revise a classificação e o PDF.
          </p>
        ) : (
          <Alert className="mt-3">
            <AlertDescription>
              <p>Este arquivo ainda não aparece na Biblioteca.</p>
              {file.publicationIssues?.map((issue) => (
                <p key={issue}>{libraryPublicationIssueLabels[issue]}</p>
              ))}
              {!file.active && (
                <p>Aplique a visibilidade Público para publicar.</p>
              )}
            </AlertDescription>
          </Alert>
        ))}
      {file.archived && !compact && (
        <Button
          type="button"
          className="mt-3"
          variant="outline"
          disabled={disabled}
          onClick={() =>
            void onApply({
              action: "unarchive",
              id: file.id,
              requestId: crypto.randomUUID(),
            })
          }
        >
          Restaurar cadastro
        </Button>
      )}
    </div>
  );
}

export function LibraryWarningIcons({
  file,
}: {
  file: LibraryEditorData["file"];
}) {
  const warnings = [
    {
      show:
        file.publicationIssues?.includes("classification") ??
        !file.subcategoryIds.length,
      title: "Classificação pendente",
      description:
        "Selecione uma subcategoria ativa em uma categoria ativa na aba Categoria para listar este arquivo na Biblioteca.",
      icon: IconCategoryMinus,
      urgent: true,
    },
    {
      show: !file.versionId,
      title: "Sem PDF",
      description:
        "Envie um PDF na aba Arquivos para disponibilizar este documento.",
      icon: IconFileTypePdf,
      urgent: true,
    },
    {
      show: !file.cover,
      title: "Sem miniatura",
      description: "Você pode adicionar uma miniatura na aba Detalhes.",
      icon: IconPhoto,
      urgent: false,
    },
    {
      show: !file.description.trim(),
      title: "Sem descrição",
      description: "Adicione uma descrição para contextualizar este arquivo.",
      icon: IconFileDescription,
      urgent: false,
    },
  ].filter((warning) => warning.show);
  if (!warnings.length)
    return <span className="text-xs text-muted-foreground">-</span>;
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Avisos do arquivo"
    >
      {warnings.map(({ title, description, icon: Icon, urgent }) => (
        <HoverCard key={title}>
          <HoverCardTrigger
            delay={100}
            closeDelay={150}
            render={
              <button
                type="button"
                aria-label={title}
                className={cn(
                  "grid size-7 place-items-center rounded-full border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  urgent
                    ? "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20"
                    : "border-warning/40 bg-warning/10 text-warning hover:bg-warning/20",
                )}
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
            <p className="font-semibold">{title}</p>
            <p className="text-muted-foreground">{description}</p>
          </HoverCardContent>
        </HoverCard>
      ))}
    </div>
  );
}
