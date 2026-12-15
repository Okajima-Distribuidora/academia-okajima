"use client";

import { IconPlus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useFileUploadDialog } from "./file-upload-provider";

export function StudioFileUploadButton() {
  const openDialog = useFileUploadDialog();
  return (
    <Button
      variant="outline-transparent"
      size="lg"
      className="rounded-full gap-2 px-3"
      onClick={openDialog}
    >
      <IconPlus data-icon="inline-start" aria-hidden="true" stroke={1.7} />
      Enviar arquivos
    </Button>
  );
}
