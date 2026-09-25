"use client";

import { Input as AntInput, AutoComplete, ConfigProvider } from "antd";
import { type ComponentRef, useEffect, useId, useRef, useState } from "react";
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
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { useStudioTitleSuggestions } from "@/hooks/queries/use-studio-title-suggestions";
import type { StudioCategory } from "@/lib/studio/categories/types";
import type { StudioContentType } from "@/lib/studio/content/contracts";
import {
  emptyContentFilters,
  type StudioContentFilters,
  uploadFilterOptions,
} from "@/lib/studio/content/filters";

function toggle<T>(items: T[], value: T) {
  return items.includes(value)
    ? items.filter((item) => item !== value)
    : [...items, value];
}

const privacyOptions = [
  { value: 0, label: "Público" },
  { value: 1, label: "Privado" },
  { value: 2, label: "Não listado" },
];

function formatFilterDate(value: string) {
  return value.split("-").reverse().join("/");
}

export function ContentFilters({
  type,
  filters,
  categories,
  pendingAction,
  onApply,
}: {
  type: StudioContentType;
  filters: StudioContentFilters;
  categories: StudioCategory[];
  pendingAction: "apply" | "clear" | null;
  onApply: (filters: StudioContentFilters, action: "apply" | "clear") => void;
}) {
  const [draft, setDraft] = useState(filters);
  const pending = pendingAction !== null;
  const id = useId();
  const titleInputRef = useRef<ComponentRef<typeof AutoComplete>>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suggestions = useStudioTitleSuggestions(type, draft.name);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "k"
      ) {
        return;
      }
      const hasVisibleModal = Array.from(
        document.querySelectorAll<HTMLElement>(
          '[role="dialog"][aria-modal="true"], [role="alertdialog"]',
        ),
      ).some((modal) => {
        const style = window.getComputedStyle(modal);
        return (
          modal.getClientRects().length > 0 &&
          style.visibility !== "hidden" &&
          style.visibility !== "collapse"
        );
      });
      if (hasVisibleModal || !titleInputRef.current) return;
      event.preventDefault();
      titleInputRef.current?.focus();
    }

    document.addEventListener("keydown", focusSearch, true);
    return () => document.removeEventListener("keydown", focusSearch, true);
  }, []);
  const categorySummary = categories
    .flatMap((category) => [
      ...(draft.categoryIds.includes(category.id) ? [category.name] : []),
      ...category.subcategories
        .filter((subcategory) => draft.subcategoryIds.includes(subcategory.id))
        .map((subcategory) => subcategory.name),
    ])
    .join(", ");
  const dateSummary =
    draft.from && draft.to
      ? `${formatFilterDate(draft.from)} - ${formatFilterDate(draft.to)}`
      : draft.from
        ? `A partir de ${formatFilterDate(draft.from)}`
        : draft.to
          ? `Até ${formatFilterDate(draft.to)}`
          : "Qualquer data";
  function apply(next: StudioContentFilters) {
    onApply(next, "apply");
  }
  return (
    <form
      aria-label="Filtros de conteúdo"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        apply(draft);
      }}
    >
      <FieldGroup className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Field className="min-w-0 md:col-span-2">
          <FieldLabel htmlFor={`${id}-name`}>Título</FieldLabel>
          <ConfigProvider
            theme={{
              token: {
                colorBgContainer: "var(--background)",
                colorBgElevated: "var(--popover)",
                colorText: "var(--foreground)",
                colorTextPlaceholder: "var(--muted-foreground)",
                colorBorder: "var(--input)",
                colorPrimary: "var(--primary)",
                borderRadius: 8,
                controlHeight: 32,
                fontFamily: "inherit",
              },
              components: {
                Input: {
                  hoverBorderColor: "var(--ring)",
                  activeBorderColor: "var(--ring)",
                  activeShadow:
                    "0 0 0 3px color-mix(in srgb, var(--ring) 50%, transparent)",
                },
                Select: {
                  optionActiveBg: "var(--accent)",
                  optionSelectedBg: "var(--accent)",
                  optionSelectedColor: "var(--accent-foreground)",
                },
              },
            }}
          >
            <AutoComplete
              ref={titleInputRef}
              className="w-full"
              value={draft.name}
              options={suggestions.titles.map((title) => ({
                value: title,
                label: <span title={title}>{title}</span>,
              }))}
              showSearch={{ filterOption: false }}
              defaultActiveFirstOption={false}
              open={suggestionsOpen && suggestions.titles.length > 0}
              onOpenChange={setSuggestionsOpen}
              onChange={(name) => setDraft((current) => ({ ...current, name }))}
              onSelect={(name) => {
                const next = { ...draft, name };
                setDraft(next);
                setSuggestionsOpen(false);
                apply(next);
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => setSuggestionsOpen(false)}
              popupRender={(menu) => <div data-lenis-prevent>{menu}</div>}
            >
              <AntInput
                id={`${id}-name`}
                aria-keyshortcuts="Control+k Meta+k"
                placeholder="Título contém..."
                maxLength={100}
                autoComplete="off"
                suffix={
                  <>
                    <span role="status" className="sr-only">
                      {suggestions.isLoading
                        ? "Buscando títulos"
                        : suggestions.isError
                          ? "Sugestões indisponíveis. Você pode digitar o título."
                          : ""}
                    </span>
                    {suggestions.isLoading && <Spinner />}
                    <Kbd>Ctrl + K</Kbd>
                  </>
                }
              />
            </AutoComplete>
          </ConfigProvider>
        </Field>
        <FilterPopover label="Categorias" summary={categorySummary || "Todas"}>
          <FieldSet>
            <FieldLegend className="sr-only">
              Categorias e subcategorias
            </FieldLegend>
            <FieldGroup
              data-lenis-prevent
              className="max-h-72 gap-4 overflow-y-auto overscroll-contain"
            >
              {categories.length === 0 && <p>Nenhuma categoria cadastrada.</p>}
              {categories.map((category) => (
                <FieldGroup key={category.id} className="gap-2">
                  <FilterCheck
                    label={category.name}
                    checked={draft.categoryIds.includes(category.id)}
                    onChange={() =>
                      setDraft({
                        ...draft,
                        categoryIds: toggle(draft.categoryIds, category.id),
                      })
                    }
                  />
                  <FieldGroup className="gap-2 pl-5">
                    {category.subcategories.map((sub) => (
                      <FilterCheck
                        key={sub.id}
                        label={sub.name}
                        checked={draft.subcategoryIds.includes(sub.id)}
                        onChange={() =>
                          setDraft({
                            ...draft,
                            subcategoryIds: toggle(
                              draft.subcategoryIds,
                              sub.id,
                            ),
                          })
                        }
                      />
                    ))}
                  </FieldGroup>
                </FieldGroup>
              ))}
            </FieldGroup>
          </FieldSet>
        </FilterPopover>
        <FilterPopover
          label="Visibilidade"
          summary={
            privacyOptions
              .filter((option) => draft.privacy.includes(option.value))
              .map((option) => option.label)
              .join(", ") || "Todas"
          }
        >
          <FieldSet>
            <FieldLegend className="sr-only">Visibilidade</FieldLegend>
            <FieldGroup className="gap-3">
              {privacyOptions.map((option) => (
                <FilterCheck
                  key={option.value}
                  label={option.label}
                  checked={draft.privacy.includes(option.value)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      privacy: toggle(draft.privacy, option.value),
                    })
                  }
                />
              ))}
            </FieldGroup>
          </FieldSet>
        </FilterPopover>
        <FilterPopover
          label="Status do envio"
          summary={
            uploadFilterOptions
              .filter((option) => draft.statuses.includes(option.value))
              .map((option) => option.label)
              .join(", ") || "Todos"
          }
        >
          <FieldSet>
            <FieldLegend className="sr-only">Status do envio</FieldLegend>
            <FieldGroup className="gap-3">
              {uploadFilterOptions.map((option) => (
                <FilterCheck
                  key={option.value}
                  label={option.label}
                  checked={draft.statuses.includes(option.value)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      statuses: toggle(draft.statuses, option.value),
                    })
                  }
                />
              ))}
            </FieldGroup>
          </FieldSet>
        </FilterPopover>
        <FilterPopover label="Data de envio" summary={dateSummary}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${id}-from`}>De</FieldLabel>
              <Input
                id={`${id}-from`}
                type="date"
                value={draft.from}
                max={draft.to || undefined}
                onChange={(event) =>
                  setDraft({ ...draft, from: event.target.value })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-to`}>Até</FieldLabel>
              <Input
                id={`${id}-to`}
                type="date"
                value={draft.to}
                min={draft.from || undefined}
                onChange={(event) =>
                  setDraft({ ...draft, to: event.target.value })
                }
              />
            </Field>
          </FieldGroup>
          {(draft.from || draft.to) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDraft({ ...draft, from: "", to: "" })}
            >
              Limpar período
            </Button>
          )}
        </FilterPopover>
        <div className="col-span-full flex min-w-0 flex-wrap items-end justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              setDraft(emptyContentFilters);
              onApply(emptyContentFilters, "clear");
            }}
          >
            {pendingAction === "clear" && (
              <Spinner aria-label="Limpando filtros" data-icon="inline-start" />
            )}
            {pendingAction === "clear" ? "Limpando..." : "Limpar"}
          </Button>
          <Button type="submit" disabled={pending}>
            {pendingAction === "apply" && (
              <Spinner
                aria-label="Aplicando filtros"
                data-icon="inline-start"
              />
            )}
            {pendingAction === "apply" ? "Aplicando..." : "Aplicar"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
