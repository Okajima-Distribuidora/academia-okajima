import { revalidatePath } from "next/cache";
import { PublicAccessControl } from "@/components/studio/public-access-control";
import { requireStudioUser } from "@/lib/auth/session";
import type { PublicContentKind } from "@/lib/public-content/contracts";
import {
  contentHref,
  publicAccessSetting,
  setPublicAccess,
} from "@/lib/public-content/server";

export async function PublicAccessSettings({
  kind,
  id,
}: {
  kind: PublicContentKind;
  id: number;
}) {
  await requireStudioUser();
  const enabled = await publicAccessSetting(kind, id);
  const href = await contentHref(kind, id);
  async function saveAction(next: boolean) {
    "use server";
    const user = await requireStudioUser();
    if (user.mustChangePassword)
      return {
        ok: false,
        message: "Defina uma nova senha antes de continuar.",
      };
    try {
      await setPublicAccess(kind, id, next, Number(user.id));
      if (href) revalidatePath(href);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível salvar o acesso público.",
      };
    }
  }
  return (
    <PublicAccessControl
      key={`${kind}:${id}`}
      initialEnabled={enabled}
      saveAction={saveAction}
    />
  );
}
