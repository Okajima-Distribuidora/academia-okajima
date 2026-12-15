"use client";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import type {
  CommentCommand,
  LibraryCatalog,
  LibraryCommand,
  LibraryComment,
  LibraryCommentsPage,
  LibraryPrivacy,
  LibraryVersion,
} from "@/lib/library/contracts";
import type { LibraryPublicationIssue } from "@/lib/library/publication";
import { validateUploadMetadata } from "@/lib/library/rules";
import {
  type LibraryStudioFilters,
  type LibraryView,
  libraryFilterParams,
} from "@/lib/library/studio-filters";
import { apiRequest } from "@/lib/query/http";
import { queryKeys } from "@/lib/query/keys";

export function useInvalidateLibrary() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: queryKeys.library.all });
}

export function libraryAssetUrl(
  id: number,
  kind: "cover" | "pdf" | "cover-candidate",
  studio = false,
  version?: string,
  download = false,
) {
  const params = new URLSearchParams({
    kind,
    studio: studio ? "1" : "0",
    redirect: "1",
    download: download ? "1" : "0",
  });
  if (version) params.set("version", version);
  return `/api/library/${id}/access?${params}`;
}
export function useLibraryCatalog(
  initial: LibraryCatalog,
  studio = false,
  search = "",
  page = 1,
) {
  return useQuery({
    queryKey: queryKeys.library.catalog(studio, search, page),
    queryFn: () =>
      apiRequest<LibraryCatalog>(
        `/api/${studio ? "studio/" : ""}library?q=${encodeURIComponent(search)}&page=${page}`,
      ),
    initialData: studio && !search && page === 1 ? initial : undefined,
  });
}
export interface LibraryEditorData {
  covers?: { id: string; active: boolean }[];
  engagement?: {
    downloads: number;
    views: number;
    viewers: number;
    readers: number;
    completed: number;
    consultedPages: number;
    comments: number;
  };
  file: {
    publicationIssues?: LibraryPublicationIssue[];
    privacy?: LibraryPrivacy;
    id: number;
    title: string;
    description: string;
    tags: string;
    subcategoryId: number | null;
    subcategoryIds: number[];
    active: boolean;
    archived: boolean;
    cover: boolean;
    versionId: string | null;
  };
  versions: LibraryVersion[];
}
export function useStudioLibraryCatalog(
  initial: LibraryCatalog,
  filters: LibraryStudioFilters,
  page: number,
  initialFilters: LibraryStudioFilters,
  view: LibraryView = "grid",
  initialView: LibraryView = "grid",
) {
  const params = libraryFilterParams(filters, page, view).toString();
  return useQuery({
    queryKey: queryKeys.library.studioCatalog(params),
    queryFn: ({ signal }) =>
      apiRequest<LibraryCatalog>(`/api/studio/library?${params}`, { signal }),
    initialData:
      params ===
      libraryFilterParams(initialFilters, initial.page, initialView).toString()
        ? initial
        : undefined,
  });
}
export function useLibraryEditor(id: number) {
  return useQuery({
    queryKey: queryKeys.library.file(id),
    queryFn: () => apiRequest<LibraryEditorData>(`/api/studio/library/${id}`),
  });
}
async function send(command: LibraryCommand) {
  return apiRequest<{ id?: number; uploadId?: string; signedUrl?: string }>(
    "/api/studio/library",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
    },
  );
}
export function useLibraryCommand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.library.all }),
  });
}
export function useLibraryUpload(id: number) {
  const client = useQueryClient();
  const [progress, setProgress] = useState(0);
  const mutation = useMutation({
    mutationFn: async ({
      file,
      kind,
      documentId = id,
      onTransferProgress,
    }: {
      file: File;
      kind: "pdf" | "cover";
      documentId?: number;
      onTransferProgress?: (loadedBytes: number) => void;
    }) => {
      validateUploadMetadata(kind, file.type, file.size);
      setProgress(0);
      onTransferProgress?.(0);
      const authorization = await send({
        action: "upload",
        id: documentId,
        kind,
        name: file.name,
        mime: file.type,
        bytes: file.size,
        requestId: crypto.randomUUID(),
      });
      if (!authorization.signedUrl || !authorization.uploadId)
        throw new Error("Resposta de upload inválida.");
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", authorization.signedUrl!);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.setRequestHeader("x-upsert", "false");
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(Math.round((e.loaded / e.total) * 95));
            onTransferProgress?.(
              Math.min(file.size, (e.loaded / e.total) * file.size),
            );
          }
        };
        xhr.onerror = () =>
          reject(new Error("Falha na conexão durante o envio."));
        xhr.onload = () =>
          xhr.status >= 200 && xhr.status < 300
            ? resolve()
            : reject(
                new Error(
                  "O Storage recusou o arquivo. Confira o limite e os formatos do bucket.",
                ),
              );
        xhr.send(file);
      });
      onTransferProgress?.(file.size);
      await send({
        action: "complete",
        id: documentId,
        uploadId: authorization.uploadId,
      });
      setProgress(100);
      return authorization.uploadId;
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.library.all }),
  });
  return { ...mutation, progress };
}
export function useLibraryAccess(
  id: number,
  studio: boolean,
  version?: string,
) {
  return useQuery({
    queryKey: queryKeys.library.access(id, studio, version),
    queryFn: ({ signal }) =>
      apiRequest<{ url: string; versionId: string }>(
        `/api/library/${id}/access?studio=${studio ? 1 : 0}${version ? `&version=${version}` : ""}`,
        { signal },
      ),
    staleTime: 120000,
    retry: 1,
  });
}
export function useLibraryComments(id: number) {
  return useInfiniteQuery({
    queryKey: queryKeys.library.comments(id),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      apiRequest<{ comments: LibraryComment[]; more: boolean }>(
        `/api/library/${id}/comments?page=${pageParam}`,
      ),
    getNextPageParam: (last, pages) =>
      last.more ? pages.length + 1 : undefined,
  });
}
export function useLibraryCommentCommand(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (command: CommentCommand) =>
      apiRequest(`/api/library/${id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.library.comments(id) }),
        client.invalidateQueries({ queryKey: queryKeys.library.file(id) }),
        client.invalidateQueries({
          queryKey: queryKeys.library.analyticsForFile(id),
        }),
      ]),
  });
}

export function useStudioLibraryComments(
  id: number,
  page: number,
  initial: LibraryCommentsPage,
  initialPage: number,
) {
  return useQuery({
    queryKey: queryKeys.library.studioComments(id, page),
    initialData: page === initialPage ? initial : undefined,
    queryFn: ({ signal }) =>
      apiRequest<LibraryCommentsPage>(
        `/api/library/${id}/comments?page=${page}`,
        { signal },
      ),
  });
}
