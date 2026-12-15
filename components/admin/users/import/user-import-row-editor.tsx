"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  type ImportField,
  type ImportValues,
  USER_IMPORT_COLUMNS,
  type UserImportRow,
} from "@/lib/admin/users/import/contracts";
import { userImportValuesSchema } from "@/lib/admin/users/import/model";

export function UserImportRowEditor({
  row,
  busy,
  onCancel,
  onSubmit,
}: {
  row: UserImportRow;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (values: ImportValues) => Promise<void>;
}) {
  const [values, setValues] = useState<ImportValues>({ ...row.values });
  const [errors, setErrors] = useState<Partial<Record<ImportField, string>>>(
    {},
  );
  const [failure, setFailure] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const firstField =
    row.issues.find((issue) => issue.field !== "row")?.field ?? "email";
  useEffect(() => {
    form.current
      ?.querySelector<HTMLInputElement>(`[name="${firstField}"]`)
      ?.focus();
  }, [firstField]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFailure(null);
    const parsed = userImportValuesSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<ImportField, string>> = {};
      for (const issue of parsed.error.issues)
        nextErrors[issue.path[0] as ImportField] ??= issue.message;
      setErrors(nextErrors);
      const first = parsed.error.issues[0]?.path[0];
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${String(first)}"]`)
        ?.focus();
      return;
    }
    setErrors({});
    try {
      await onSubmit(values);
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : "Não foi possível conferir a correção. Tente novamente.",
      );
    }
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={submit}
      aria-label={`Corrigir linha ${row.line}`}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-muted-foreground">
        Edite os dados e confira novamente. A correção fica nesta análise; o
        Excel original e o banco não serão alterados.
      </p>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {USER_IMPORT_COLUMNS.map((column) => (
          <Field
            key={column.key}
            data-invalid={Boolean(errors[column.key])}
            data-disabled={busy}
          >
            <FieldLabel htmlFor={`${id}-${column.key}`}>
              {column.label}
              {!column.required && " (opcional)"}
            </FieldLabel>
            <Input
              id={`${id}-${column.key}`}
              name={column.key}
              type={column.key === "email" ? "email" : "text"}
              inputMode={column.key === "cpf" ? "numeric" : undefined}
              autoComplete="off"
              value={values[column.key]}
              disabled={busy}
              aria-required={column.required}
              aria-invalid={Boolean(errors[column.key])}
              aria-describedby={
                errors[column.key] ? `${id}-${column.key}-error` : undefined
              }
              maxLength={
                { email: 255, cpf: 14, username: 255, fullName: 101 }[
                  column.key
                ]
              }
              onChange={(event) =>
                setValues((previous) => ({
                  ...previous,
                  [column.key]: event.target.value,
                }))
              }
            />
            <FieldError id={`${id}-${column.key}-error`}>
              {errors[column.key]}
            </FieldError>
          </Field>
        ))}
      </FieldGroup>
      {failure && <FieldError>{failure}</FieldError>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          type="button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancelar edição
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? "Reanalisando…" : "Conferir correção"}
        </Button>
      </div>
    </form>
  );
}
