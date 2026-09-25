"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";
import type {
  StudioContentPage,
  StudioContentType,
} from "@/lib/studio/content/contracts";
import {
  contentSearchParams,
  emptyContentFilters,
} from "@/lib/studio/content/filters";

export function useStudioTitleSuggestions(
  type: StudioContentType,
  value: string,
) {
  const name = value.trim().slice(0, 100);
  const [debouncedName, setDebouncedName] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedName(name), 250);
    return () => window.clearTimeout(timeout);
  }, [name]);

  const query = useQuery({
    queryKey: queryKeys.studio.titleSuggestions(type, debouncedName),
    enabled: name.length >= 2 && name === debouncedName,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const params = contentSearchParams(type, 1, {
        ...emptyContentFilters,
        name: debouncedName,
      });
      const page = await apiRequest<StudioContentPage>(
        `/api/studio/content?${params}`,
        { signal },
      );
      return [...new Set(page.items.map((item) => item.title))].slice(0, 8);
    },
  });

  return {
    titles:
      name.length >= 2 && name === debouncedName ? (query.data ?? []) : [],
    isLoading: name.length >= 2 && (name !== debouncedName || query.isFetching),
    isError: name === debouncedName && query.isError,
  };
}
