"use client";

import { useEffect } from "react";
import { useStudioSidebarState } from "@/components/studio/layout/studio-sidebar-context";

interface VideoEditorSidebarStateProps {
  title: string;
  duration: string;
  vimeoId: string | null;
  thumbnailUrl: string | null;
}

export function VideoEditorSidebarState({
  title,
  duration,
  vimeoId,
  thumbnailUrl,
}: VideoEditorSidebarStateProps) {
  const { setVideoDetails } = useStudioSidebarState();

  useEffect(() => {
    setVideoDetails({ title, duration, vimeoId, thumbnailUrl });
  }, [duration, setVideoDetails, thumbnailUrl, title, vimeoId]);

  return null;
}
