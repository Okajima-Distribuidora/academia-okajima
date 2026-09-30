"use client";

import { IconPencil } from "@tabler/icons-react";
import { ConfigProvider, Input as AntInput } from "antd";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { CategoryEditState } from "@/lib/studio/categories/types";

type Subcategory = {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
};

export function EditSubcategoryDialog({
  subcategory,
  action,
  instanceKey,
}: {
  subcategory: Subcategory;
  action: (formData: FormData) => Promise<CategoryEditState>;
  instanceKey: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isActive, setIsActive] = useState(subcategory.isActive);
  const prefix = `edit-subcategory-${subcategory.id}-${instanceKey}`;

  async function save(formData: FormData) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await action(formData);
      if (result.status === "success") {
        setOpen(false);
        toast.add({ title: result.message, type: "success" });
        router.refresh();
      } else {
        setError(result.message);
      }
    } catch {
      setError("Não foi possível salvar a subcategoria. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setOpen(next);
        if (next) {
          setError("");
          setIsActive(subcategory.isActive);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="default"
            aria-label={`Editar subcategoria ${subcategory.name}`}
            title="Editar subcategoria"
            className="shrink-0"
          >
            <IconPencil aria-hidden="true" />
          </Button>
        }
      />
      <DialogContent className="min-h-136 sm:max-w-2xl">
        <form action={save} className="flex min-h-128 flex-col gap-6">
          <input type="hidden" name="subcategoryId" value={subcategory.id} />
          <DialogHeader>
            <DialogTitle>Editar subcategoria</DialogTitle>
            <DialogDescription>
              Atualize o título, a descrição e o status. O endereço público e os
              vínculos existentes continuam iguais.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${prefix}-name`}>Título</FieldLabel>
              <Input
                id={`${prefix}-name`}
                name="name"
                className="sm:max-w-md"
                defaultValue={subcategory.name}
                maxLength={120}
                required
                autoFocus
                disabled={saving}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${prefix}-description`}>
                Descrição
              </FieldLabel>
              <ConfigProvider
                theme={{
                  token: {
                    colorBgContainer: "var(--background)",
                    colorBorder: "var(--input)",
                    colorPrimary: "var(--primary)",
                    colorText: "var(--foreground)",
                    colorTextPlaceholder: "var(--muted-foreground)",
                  },
                  components: {
                    Input: {
                      activeBg: "var(--background)",
                      activeBorderColor: "var(--primary)",
                      activeShadow:
                        "0 0 0 3px color-mix(in srgb, var(--primary) 40%, transparent)",
                      hoverBg: "var(--background)",
                      hoverBorderColor: "var(--primary)",
                    },
                  },
                }}
              >
                <AntInput.TextArea
                  id={`${prefix}-description`}
                  name="description"
                  defaultValue={subcategory.description ?? ""}
                  maxLength={500}
                  showCount
                  allowClear
                  autoSize={{ minRows: 8, maxRows: 14 }}
                  disabled={saving}
                  placeholder="Adicione uma descrição para a subcategoria."
                  className="upload-description-textarea"
                />
              </ConfigProvider>
              <FieldDescription>
                Texto curto para orientar a organização interna do Studio.
              </FieldDescription>
            </Field>
            <Field
              orientation="horizontal"
              className="items-center rounded-lg border p-4"
            >
              <input
                type="hidden"
                name="status"
                value={isActive ? "active" : "inactive"}
              />
              <Switch
                id={`${prefix}-status`}
                size="default"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={saving}
              />
              <FieldContent>
                <FieldLabel htmlFor={`${prefix}-status`}>
                  Status: {isActive ? "Ativa" : "Inativa"}
                </FieldLabel>
                <FieldDescription>
                  Ao desativar, a subcategoria e os vídeos e arquivos vinculados
                  deixam de aparecer nela na Academia.
                </FieldDescription>
              </FieldContent>
            </Field>
          </FieldGroup>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="mt-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Spinner data-icon="inline-start" />}
              Salvar alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
