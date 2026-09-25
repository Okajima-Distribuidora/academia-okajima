"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";

export function useUploadVideoThumbnail(publicId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.set("image", file);
      return apiRequest<{ ok: true }>(
        `/api/studio/content/${encodeURIComponent(publicId)}/thumbnail`,
        { method: "POST", body },
      );
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.studio.all }),
  });
}

export function thumbnailActionHref(publicId: string, uri: string) {
  const pictureId = uri.split("/").at(-1) ?? "";
  return `/api/studio/content/${encodeURIComponent(publicId)}/thumbnail/${encodeURIComponent(pictureId)}`;
}

export function useDeleteThumbnail(publicId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (uri: string) =>
      apiRequest<{ ok: true }>(thumbnailActionHref(publicId, uri), {
        method: "DELETE",
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.studio.all }),
  });
}

export function useSetPrimaryThumbnail(publicId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (uri: string) =>
      apiRequest<{ ok: true }>(thumbnailActionHref(publicId, uri), {
        method: "PATCH",
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.studio.all }),
  });
}
