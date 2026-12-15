"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { LibraryUploadDialog } from "@/components/library/upload-dialog";
import type { StudioCategory } from "@/lib/studio/categories/types";

const FileUploadContext = createContext<(() => void) | null>(null);

export function FileUploadDialogProvider({
  children,
  categories,
  enabled,
}: {
  children: ReactNode;
  categories: StudioCategory[];
  enabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const openDialog = useCallback(() => setOpen(true), []);
  const folders = useMemo(
    () =>
      categories.map((category) => ({
        id: category.id,
        name: category.name,
        active: category.isActive,
        count: 0,
        subcategories: category.subcategories.map((subcategory) => ({
          id: subcategory.id,
          name: subcategory.name,
          active: subcategory.isActive,
          count: 0,
        })),
      })),
    [categories],
  );

  return (
    <FileUploadContext.Provider value={openDialog}>
      {children}
      {enabled && (
        <LibraryUploadDialog
          folders={folders}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </FileUploadContext.Provider>
  );
}

export function useFileUploadDialog() {
  const openDialog = useContext(FileUploadContext);
  if (!openDialog)
    throw new Error(
      "useFileUploadDialog must be used inside FileUploadDialogProvider",
    );
  return openDialog;
}
