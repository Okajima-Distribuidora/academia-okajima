import type { ReactNode } from "react";
import { VideoEditorShell } from "@/components/studio/content/video-editor-shell";

export default function VideoEditorLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <VideoEditorShell>{children}</VideoEditorShell>;
}
