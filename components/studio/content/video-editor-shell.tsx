"use client";

import { type ReactNode, useEffect } from "react";
import { useStudioSidebarState } from "@/components/studio/layout/studio-sidebar-context";
import { VideoEditorLoading } from "./video-editor-loading";

export function VideoEditorShell({ children }: { children: ReactNode }) {
  const { isEditorPending, pendingEditorSection, setVideoDetails } =
    useStudioSidebarState();

  useEffect(
    () => () => {
      setVideoDetails(null);
    },
    [setVideoDetails],
  );

  return (
    <div
      className="flex min-h-full min-w-0 flex-1 flex-col"
      aria-busy={isEditorPending}
    >
      {isEditorPending ? (
        <VideoEditorLoading section={pendingEditorSection} />
      ) : null}
      <div
        className={
          isEditorPending ? "hidden" : "flex min-h-full min-w-0 flex-1"
        }
      >
        {children}
      </div>
    </div>
  );
}
