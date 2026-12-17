import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { libraryError, routeId } from "@/lib/library/api";
import { resolveLibraryAccess } from "@/lib/library/server";
import { signedLibraryUrl } from "@/lib/library/storage";
import { getPublicContent } from "@/lib/public-content/server";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const params = new URL(request.url).searchParams;
    const id = routeId((await context.params).id);
    const user = await getCurrentUser();
    if (!user) {
      const headers = { "Cache-Control": "private, no-store" };
      const item = await getPublicContent("arquivo", id);
      const kind = params.get("kind") ?? "pdf";
      if (
        !item?.version ||
        params.get("studio") === "1" ||
        !["pdf", "cover"].includes(kind) ||
        (params.has("version") && params.get("version") !== item.version.id)
      )
        return Response.json(
          { message: "Arquivo não disponível." },
          { status: 404, headers },
        );
      if (kind === "cover" && !item.cover)
        return Response.json(
          { message: "Capa não disponível." },
          { status: 404, headers },
        );
      const url =
        kind === "cover"
          ? await signedLibraryUrl(item.cover!.bucket, item.cover!.path)
          : await signedLibraryUrl(
              item.version.bucket,
              item.version.path,
              params.get("download") === "1" ? item.version.name : undefined,
            );
      if (params.get("redirect") === "1")
        return new Response(null, {
          status: 302,
          headers: { ...headers, Location: url },
        });
      return Response.json({ url, versionId: item.version.id }, { headers });
    }
    if (user.mustChangePassword) throw new Error("Sessão inválida.");
    const studio = user.isStudioAdmin && params.get("studio") === "1";
    const { url, versionId } = await resolveLibraryAccess(
      id,
      params.get("kind") ?? "pdf",
      studio,
      params.get("version") ?? undefined,
      params.get("download") === "1",
      {
        userId: Number(user.id),
        isAdmin: user.isStudioAdmin,
        requestId: z
          .string()
          .uuid()
          .parse(params.get("requestId") ?? randomUUID()),
      },
    );
    if (params.get("redirect") === "1")
      return new Response(null, {
        status: 302,
        headers: { Location: url, "Cache-Control": "private, no-store" },
      });
    return Response.json(
      {
        url,
        versionId,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return libraryError(e);
  }
}
