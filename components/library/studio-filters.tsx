"use client";
import { useId, useState } from "react";
import {
  FilterCheck,
  FilterPopover,
} from "@/components/studio/layout/filter-controls";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { LibraryFolder } from "@/lib/library/contracts";
import {
  emptyLibraryFilters,
  type LibraryStudioFilters,
  visibilityOptions,
} from "@/lib/library/studio-filters";

function toggle<T>(items: T[], item: T) {
  return items.includes(item)
    ? items.filter((i) => i !== item)
    : [...items, item];
}
export function LibraryFilters({
  filters,
  folders,
  pending,
  onApply,
}: {
  filters: LibraryStudioFilters;
  folders: LibraryFolder[];
  pending: boolean;
  onApply: (filters: LibraryStudioFilters) => void;
}) {
  const [draft, setDraft] = useState(filters);
  const id = useId();
  const dateLabel = (value: string) => value.split("-").reverse().join("/");
  return (
    <form
      aria-label="Filtros da biblioteca"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
    >
      <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Field className="min-w-0 md:col-span-3">
          <FieldLabel htmlFor={`${id}-name`}>Nome</FieldLabel>
          <Input
            id={`${id}-name`}
            value={draft.name}
            maxLength={100}
            placeholder="Nome do arquivo contém…"
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </Field>
        <FilterPopover
          label="Categorias"
          summary={
            folders
              .filter((f) => draft.categoryIds.includes(f.id))
              .map((f) => f.name)
              .join(", ") || "Todas"
          }
        >
          <FieldSet>
            <FieldLegend className="sr-only">Categorias</FieldLegend>
            <FieldGroup
              className="max-h-72 gap-3 overflow-y-auto"
              data-lenis-prevent
            >
              {!folders.length && <p>Nenhuma categoria cadastrada.</p>}
              {folders.map((folder) => (
                <FilterCheck
                  key={folder.id}
                  label={folder.name}
                  checked={draft.categoryIds.includes(folder.id)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      categoryIds: toggle(draft.categoryIds, folder.id),
                    })
                  }
                />
              ))}
            </FieldGroup>
          </FieldSet>
        </FilterPopover>
        <FilterPopover
          label="Visibilidade"
          summary={
            visibilityOptions
              .filter((o) => draft.visibility.includes(o.value))
              .map((o) => o.label)
              .join(", ") || "Todas"
          }
        >
          <FieldSet>
            <FieldLegend className="sr-only">Visibilidade</FieldLegend>
            <FieldGroup className="gap-3">
              {visibilityOptions.map((option) => (
                <FilterCheck
                  key={option.value}
                  label={option.label}
                  checked={draft.visibility.includes(option.value)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      visibility: toggle(draft.visibility, option.value),
                    })
                  }
                />
              ))}
            </FieldGroup>
          </FieldSet>
        </FilterPopover>
        <FilterPopover
          label="Data de atualização"
          summary={
            draft.from || draft.to
              ? `${draft.from ? dateLabel(draft.from) : "Início"} – ${draft.to ? dateLabel(draft.to) : "Hoje"}`
              : "Qualquer data"
          }
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${id}-from`}>De</FieldLabel>
              <Input
                id={`${id}-from`}
                type="date"
                value={draft.from}
                max={draft.to || undefined}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-to`}>Até</FieldLabel>
              <Input
                id={`${id}-to`}
                type="date"
                value={draft.to}
                min={draft.from || undefined}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
            </Field>
          </FieldGroup>
        </FilterPopover>
        <div className="col-span-full flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              setDraft(emptyLibraryFilters);
              onApply(emptyLibraryFilters);
            }}
          >
            Limpar
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Spinner data-icon="inline-start" />}Aplicar
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
