"use client";

import { IconSearch } from "@tabler/icons-react";
import { AutoComplete, Input } from "antd";
import { useSearchParams } from "next/navigation";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

export function UsersSearch({ search }: { search: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(search);
  const [results, setResults] = useState<
    Array<{ id: number; username: string; name: string; rca: string }>
  >([]);
  const [suggestionsEnabled, setSuggestionsEnabled] = useState(false);

  useEffect(() => {
    setValue(search);
    setResults([]);
    setSuggestionsEnabled(false);
  }, [search]);

  useEffect(() => {
    const normalizedSearch = value.trim().slice(0, 120);
    if (!suggestionsEnabled || normalizedSearch.length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/admin/users/search?q=${encodeURIComponent(normalizedSearch)}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          setResults([]);
          return;
        }

        const data = (await response.json()) as {
          results?: Array<{
            id: number;
            username: string;
            name: string;
            rca: string;
          }>;
        };
        if (!controller.signal.aborted) {
          setResults(
            Array.isArray(data.results) ? data.results.slice(0, 7) : [],
          );
        }
      } catch {
        if (!controller.signal.aborted) setResults([]);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [suggestionsEnabled, value]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams(searchParams.toString());
    const normalizedSearch = value.trim().slice(0, 120);
    params.delete("pagina");

    if (normalizedSearch) {
      params.set("busca", normalizedSearch);
    } else {
      params.delete("busca");
    }

    const query = params.toString();
    setResults([]);
    setSuggestionsEnabled(false);
    router.push(query ? `/admin/usuarios?${query}` : "/admin/usuarios");
  }

  function selectUser(identifier: string) {
    setValue(identifier);
    setResults([]);
    setSuggestionsEnabled(false);

    const params = new URLSearchParams(searchParams.toString());
    params.set("busca", identifier);
    params.delete("pagina");
    router.push(`/admin/usuarios?${params.toString()}`);
  }

  return (
    <form
      role="search"
      aria-label="Pesquisar usuários"
      className="admin-users-search w-full sm:w-96"
      onSubmit={handleSubmit}
    >
      <FieldGroup>
        <Field>
          <FieldLabel className="sr-only" htmlFor="users-search">
            Nome ou RCA
          </FieldLabel>
          <AutoComplete
            className="w-full"
            classNames={{ popup: { root: "admin-users-search-popup" } }}
            filterOption={false}
            notFoundContent={null}
            options={results.map((result) => ({
              label: (
                <div className="flex min-w-0 items-center justify-between gap-3 py-1">
                  <span className="truncate font-medium">{result.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    RCA: {result.rca || "Não informado"}
                  </span>
                </div>
              ),
              value: String(result.id),
            }))}
            popupMatchSelectWidth
            value={value}
            onSearch={(nextValue) => {
              setValue(nextValue);
              setSuggestionsEnabled(true);
            }}
            onSelect={(id) => {
              const selectedUser = results.find(
                (result) => String(result.id) === id,
              );

              if (selectedUser)
                selectUser(selectedUser.rca || selectedUser.username);
            }}
          >
            <Input
              id="users-search"
              name="busca"
              type="search"
              placeholder="Nome ou RCA"
              maxLength={120}
              size="large"
              autoComplete="off"
              prefix={
                <IconSearch
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              }
            />
          </AutoComplete>
        </Field>
      </FieldGroup>
    </form>
  );
}
