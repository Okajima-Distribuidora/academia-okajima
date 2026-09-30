"use client";

import { IconPencil } from "@tabler/icons-react";
import { Input as AntInput, ConfigProvider } from "antd";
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
import type {
  CategoryEditState,
  StudioCategoryDetails,
} from "@/lib/studio/categories/types";

export function EditCategoryDialog({
  category,
  action,
  trigger = "icon",
  disabled = false,
}: {
  category: StudioCategoryDetails;
  action: (formData: FormData) => Promise<CategoryEditState>;
  trigger?: "icon" | "button";
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isActive, setIsActive] = useState(category.isActive);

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
      setError("Não foi possível salvar a categoria. Tente novamente.");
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
          setIsActive(category.isActive);
        }
      }}
    >
      <DialogTrigger
        render={
          trigger === "icon" ? (
            <Button
              type="button"
              size="icon-sm"
              variant="default"
              aria-label={`Editar categoria ${category.name}`}
              title="Editar categoria"
              className="shrink-0"
              disabled={disabled}
            >
              <IconPencil aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="default"
              disabled={disabled}
            >
              <IconPencil data-icon="inline-start" aria-hidden="true" />
              Editar
            </Button>
          )
        }
      />
      <DialogContent className="min-h-136 sm:max-w-2xl">
        <form action={save} className="flex min-h-128 flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Editar categoria</DialogTitle>
            <DialogDescription>
              Atualize o título, a descrição e o status da categoria. O endereço
              público continua igual.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="edit-category-name">Título</FieldLabel>
              <Input
                id="edit-category-name"
                name="name"
                className="sm:max-w-md"
                defaultValue={category.name}
                maxLength={120}
                required
                autoFocus
                disabled={saving}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="edit-category-description">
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
                  id="edit-category-description"
                  name="description"
                  defaultValue={category.description ?? ""}
                  maxLength={500}
                  showCount
                  allowClear
                  autoSize={{ minRows: 8, maxRows: 14 }}
                  disabled={saving}
                  placeholder="Adicione uma descrição para a categoria."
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
                id="edit-category-status"
                size="default"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={saving}
              />
              <FieldContent>
                <FieldLabel htmlFor="edit-category-status">
                  Status: {isActive ? "Ativa" : "Inativa"}
                </FieldLabel>
                <FieldDescription>
                  Ao desativar, a categoria e os vídeos e arquivos vinculados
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
