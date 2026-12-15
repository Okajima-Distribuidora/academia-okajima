"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  UserImportApplied,
  UserImportCorrection,
  UserImportReport,
  UserImportUpdate,
} from "@/lib/admin/users/import/contracts";
import { ApiError, apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";

export function useApplyUserImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      file,
      corrections,
      updates,
    }: {
      file: File;
      corrections: UserImportCorrection[];
      updates: UserImportUpdate[];
    }) => {
      const body = new FormData();
      body.append("file", file);
      body.append("corrections", JSON.stringify(corrections));
      body.append("updates", JSON.stringify(updates));
      return apiRequest<UserImportApplied>("/api/admin/users/import/apply", {
        method: "POST",
        body,
      });
    },
    onSuccess: async (result) => {
      if (!result.updated && !result.created) return;
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.users.all,
      });
    },
    retry: false,
    gcTime: 0,
  });
}

export const userImportTemplateHref = "/api/admin/users/import/template";

export function useDownloadUserImportTemplate() {
  return useMutation({
    mutationFn: async ({ signal }: { signal: AbortSignal }) => {
      const response = await fetch(userImportTemplateHref, {
        signal,
        cache: "no-store",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new ApiError(
          payload?.message ??
            "Não foi possível preparar o modelo. Tente novamente.",
          response.status,
        );
      }
      const file = await response.blob();
      signal.throwIfAborted();
      if (!file.size)
        throw new Error("O modelo veio vazio. Tente baixar novamente.");
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "modelo-usuarios-academia.xlsx";
      document.body.append(link);
      link.click();
      link.remove();
      // Let the browser accept the download before releasing the object URL.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    retry: false,
    gcTime: 0,
  });
}

export function useAnalyzeUserImport() {
  return useMutation({
    mutationFn: async ({
      file,
      signal,
      corrections = [],
    }: {
      file: File;
      signal: AbortSignal;
      corrections?: UserImportCorrection[];
    }) => {
      const body = new FormData();
      body.append("file", file);
      if (corrections.length)
        body.append("corrections", JSON.stringify(corrections));
      return apiRequest<UserImportReport>("/api/admin/users/import/analyze", {
        method: "POST",
        body,
        signal,
      });
    },
    retry: false,
    gcTime: 0,
  });
}
