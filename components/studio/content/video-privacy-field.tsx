"use client";

import {
  IconChevronDown,
  IconLink,
  IconLock,
  IconWorld,
} from "@tabler/icons-react";
import { useState } from "react";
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
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useInvalidateStudioContent } from "@/hooks/queries/use-studio-content";
import { FeaturedPrivacyDialog } from "./featured-privacy-dialog";

export function VideoPrivacyField({
  privacy: initialPrivacy,
  featured,
  title,
  savePrivacyAction,
  disabled = false,
  requiresCategory = false,
}: {
  privacy: number;
  featured: number;
  title: string;
  savePrivacyAction: (
    privacy: number,
    confirmFeatured: boolean,
    removeFeatured: boolean,
  ) => Promise<{ ok: boolean; message?: string }>;
  disabled?: boolean;
  requiresCategory?: boolean;
}) {
  const privacy = String(initialPrivacy);
  const [draftPrivacy, setDraftPrivacy] = useState(privacy);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const invalidateContent = useInvalidateStudioContent();
  async function applyPrivacy(confirmFeatured = false, removeFeatured = false) {
    if (pending || disabled) return;
    setPending(true);
    try {
      const result = await savePrivacyAction(
        Number(draftPrivacy),
        confirmFeatured,
        removeFeatured,
      );
      if (!result.ok)
        throw new Error(
          result.message ?? "Não foi possível salvar a privacidade.",
        );
      setConfirming(false);
      setOpen(false);
      await invalidateContent();
      toast.add({ title: "Privacidade atualizada.", type: "success" });
    } catch (error) {
      toast.add({
        title:
          error instanceof Error
            ? error.message
            : "Não foi possível salvar a privacidade.",
        type: "error",
      });
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          if (pending) return;
          if (nextOpen) setDraftPrivacy(privacy);
          setOpen(nextOpen);
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              disabled={disabled || pending}
              variant="outline"
              size="lg"
              className="h-auto min-h-16 w-full justify-between px-4 py-3"
            />
          }
          aria-label="Alterar visibilidade do vídeo"
        >
          <span className="flex min-w-0 flex-col gap-1 text-left">
            <span className="text-xs text-muted-foreground">Visibilidade</span>
            <span className="flex items-center gap-2">
              {privacy === "0" ? (
                <IconWorld />
              ) : privacy === "2" ? (
                <IconLink />
              ) : (
                <IconLock />
              )}
              {privacy === "0"
                ? "Público"
                : privacy === "2"
                  ? "Não listado"
                  : "Privado"}
            </span>
          </span>
          <IconChevronDown />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          side="bottom"
          sideOffset={6}
          className="w-96 max-w-[calc(100vw-2rem)] gap-4 p-4"
        >
          <PopoverHeader className="sr-only">
            <PopoverTitle>Visibilidade do vídeo</PopoverTitle>
            <PopoverDescription>
              Defina quem poderá encontrar e assistir a este conteúdo.
            </PopoverDescription>
          </PopoverHeader>
          <FieldSet className="rounded-lg border p-4">
            <FieldLegend>Salvar ou publicar</FieldLegend>
            {requiresCategory && (
              <FieldDescription>
                Sem categoria ativa, o vídeo fica privado automaticamente.
                Vincule uma categoria para poder publicá-lo.
              </FieldDescription>
            )}
            <RadioGroup
              disabled={pending}
              value={draftPrivacy}
              onValueChange={setDraftPrivacy}
              className="gap-4"
            >
              <Field orientation="horizontal">
                <RadioGroupItem value="1" id="privacy-private" />
                <FieldLabel htmlFor="privacy-private">Privado</FieldLabel>
              </Field>
              <Field
                orientation="horizontal"
                data-disabled={requiresCategory || undefined}
              >
                <RadioGroupItem
                  value="2"
                  id="privacy-unlisted"
                  disabled={requiresCategory}
                />
                <FieldLabel htmlFor="privacy-unlisted">Não listado</FieldLabel>
              </Field>
              <Field
                orientation="horizontal"
                data-disabled={requiresCategory || undefined}
              >
                <RadioGroupItem
                  value="0"
                  id="privacy-public"
                  disabled={requiresCategory}
                />
                <FieldLabel htmlFor="privacy-public">Público</FieldLabel>
              </Field>
            </RadioGroup>
          </FieldSet>
          <div className="flex justify-end gap-2 border-t pt-4">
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
              disabled={pending || disabled || draftPrivacy === privacy}
              onClick={() => {
                if (draftPrivacy === privacy) return;
                if (draftPrivacy !== "0" && featured > 0) {
                  setOpen(false);
                  setConfirming(true);
                  return;
                }
                void applyPrivacy();
              }}
            >
              {pending && <Spinner data-icon="inline-start" />}
              {pending ? "Aplicando..." : "Aplicar"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {confirming ? (
        <FeaturedPrivacyDialog
          title={title}
          visibilityLabel={draftPrivacy === "2" ? "não listado" : "privado"}
          pending={pending}
          confirmLabel="Aplicar privacidade"
          onCancel={() => setConfirming(false)}
          onConfirm={(remove) => void applyPrivacy(true, remove)}
        />
      ) : null}
    </div>
  );
}
