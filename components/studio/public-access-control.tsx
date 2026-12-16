"use client";

import { IconChevronDown, IconLock, IconWorld } from "@tabler/icons-react";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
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

export function PublicAccessControl({
  initialEnabled,
  saveAction,
}: {
  initialEnabled: boolean;
  saveAction: (enabled: boolean) => Promise<{ ok: boolean; message?: string }>;
}) {
  const id = useId();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [draft, setDraft] = useState(String(initialEnabled));
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  function apply() {
    if (pending || draft === String(enabled)) return;
    const next = draft === "true";
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        const result = await saveAction(next);
        if (!result.ok)
          throw new Error(
            result.message ?? "Não foi possível salvar o acesso público.",
          );
        setEnabled(next);
        setNotice(
          next ? "Acesso público liberado." : "Acesso público desativado.",
        );
        setOpen(false);
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : "Não foi possível salvar o acesso público.",
        );
      }
    });
  }
  return (
    <div>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          if (next) {
            setDraft(String(enabled));
            setError("");
            setNotice("");
          }
          setOpen(next);
        }}
      >
        <PopoverTrigger
          aria-label="Alterar acesso sem login"
          render={
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending}
              className="h-auto min-h-16 w-full justify-between px-4 py-3"
            />
          }
        >
          <span className="flex min-w-0 flex-col gap-1 text-left">
            <span className="text-xs text-muted-foreground">
              Acesso sem login
            </span>
            <span className="flex items-center gap-2">
              {enabled ? (
                <IconWorld aria-hidden="true" />
              ) : (
                <IconLock aria-hidden="true" />
              )}
              {enabled ? "Liberado" : "Exige login"}
            </span>
          </span>
          <IconChevronDown data-icon="inline-end" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="bottom"
          sideOffset={6}
          className="w-96 max-w-[calc(100vw-2rem)] gap-4 p-4"
        >
          <PopoverHeader className="sr-only">
            <PopoverTitle>Acesso sem login</PopoverTitle>
            <PopoverDescription>
              Defina se visitantes podem abrir este conteúdo sem entrar na
              academia.
            </PopoverDescription>
          </PopoverHeader>
          <FieldSet className="rounded-lg border p-4">
            <FieldLegend>Quem pode acessar</FieldLegend>
            <FieldDescription>
              O acesso sem login funciona enquanto o conteúdo estiver publicado
              como público.
            </FieldDescription>
            <RadioGroup
              disabled={pending}
              value={draft}
              onValueChange={setDraft}
              className="gap-4"
            >
              <Field orientation="horizontal">
                <RadioGroupItem value="false" id={`${id}-login`} />
                <FieldLabel htmlFor={`${id}-login`}>
                  Somente com login
                </FieldLabel>
              </Field>
              <Field orientation="horizontal">
                <RadioGroupItem value="true" id={`${id}-public`} />
                <FieldLabel htmlFor={`${id}-public`}>
                  Qualquer pessoa com o link
                </FieldLabel>
              </Field>
            </RadioGroup>
          </FieldSet>
          {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Separator />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={pending || draft === String(enabled)}
              onClick={apply}
            >
              {pending && <Spinner data-icon="inline-start" />}
              {pending ? "Aplicando..." : "Aplicar"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <p role="status" className="sr-only">
        {notice}
      </p>
    </div>
  );
}
