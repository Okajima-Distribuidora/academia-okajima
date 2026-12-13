"use client";

import { useSearchParams } from "next/navigation";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useMemo,
  useState,
  useTransition,
} from "react";

export interface StudioVideoSidebarDetails {
  title: string;
  duration: string;
  vimeoId: string | null;
  thumbnailUrl: string | null;
}

export type StudioVideoEditorSection =
  | "details"
  | "comments"
  | "analytics"
  | "categories";

interface StudioSidebarContextValue {
  isEditorPending: boolean;
  pendingEditorSection: StudioVideoEditorSection;
  navigateEditor: (href: string) => void;
  activeEditorSection: StudioVideoEditorSection;
  videoDetails: StudioVideoSidebarDetails | null;
  setVideoDetails: Dispatch<SetStateAction<StudioVideoSidebarDetails | null>>;
}

const StudioSidebarContext = createContext<StudioSidebarContextValue | null>(
  null,
);

export function StudioSidebarStateProvider({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const section = searchParams.get("aba");
  const activeEditorSection: StudioVideoEditorSection =
    section === "comentarios"
      ? "comments"
      : section === "analises"
        ? "analytics"
        : section === "categorias"
          ? "categories"
          : "details";
  const [isEditorPending, startTransition] = useTransition();
  const [pendingEditorSection, setPendingEditorSection] =
    useState<StudioVideoEditorSection>("details");
  const [videoDetails, setVideoDetails] =
    useState<StudioVideoSidebarDetails | null>(null);
  const value = useMemo(
    () => ({
      isEditorPending,
      pendingEditorSection,
      navigateEditor: (href: string) => {
        const section = new URL(href, "http://localhost").searchParams.get(
          "aba",
        );
        setPendingEditorSection(
          section === "comentarios"
            ? "comments"
            : section === "analises"
              ? "analytics"
              : section === "categorias"
                ? "categories"
                : "details",
        );
        startTransition(() => router.push(href, { scroll: false }));
      },
      activeEditorSection,
      videoDetails,
      setVideoDetails,
    }),
    [
      activeEditorSection,
      videoDetails,
      isEditorPending,
      pendingEditorSection,
      router,
    ],
  );

  return (
    <StudioSidebarContext.Provider value={value}>
      {children}
    </StudioSidebarContext.Provider>
  );
}

export function useStudioSidebarState() {
  const context = useContext(StudioSidebarContext);
  if (!context) {
    throw new Error(
      "useStudioSidebarState must be used within StudioSidebarStateProvider.",
    );
  }

  return context;
}
