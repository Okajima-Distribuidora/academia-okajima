"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";

export function FeaturedPrivacyDialog({
  title,
  pending = false,
  confirmLabel = "Tornar privado",
  onCancel,
  onConfirm,
  visibilityLabel = "privado",
}: {
  title: string;
  pending?: boolean;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (removeFeatured: boolean) => void;
  visibilityLabel?: "privado" | "não listado";
}) {
  const [removeFeatured, setRemoveFeatured] = useState(false);
  const id = useId();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onCancel();
      }}
    >
      <DialogContent showCloseButton={false} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Tornar {visibilityLabel} um vídeo em destaque?
          </DialogTitle>
          <DialogDescription>
            O vídeo “{title}” está marcado como destaque. Tem certeza de que
            deseja torná-lo {visibilityLabel}?
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Enquanto estiver {visibilityLabel}, ele será substituído. Mantendo a
          marcação, sua posição original ficará reservada: ao voltar a público,
          ele retorna a essa posição, mesmo que o substituto tenha sido movido.
        </p>
        <Field orientation="horizontal">
          <Checkbox
            id={id}
            checked={removeFeatured}
            onCheckedChange={setRemoveFeatured}
            disabled={pending}
            aria-describedby={`${id}-help`}
          />
          <FieldLabel htmlFor={id}>
            Remover também a marcação de destaque
          </FieldLabel>
        </Field>
        <p id={`${id}-help`} className="text-sm text-muted-foreground">
          Se marcar esta opção, o vídeo ficará {visibilityLabel} e perderá a
          marcação. O sistema preencherá a vaga com o último vídeo público
          publicado disponível. Ele não voltará pela seleção anterior ao ser
          público novamente.
        </p>
        <p className="text-xs text-muted-foreground">
          Mesmo sem marcar, a vaga será preenchida enquanto ele estiver{" "}
          {visibilityLabel}. A substituição depende de haver outro vídeo público
          elegível.
        </p>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onCancel}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={pending}
            onClick={() => onConfirm(removeFeatured)}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {pending ? "Salvando..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
