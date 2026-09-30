import { randomUUID } from "node:crypto";
import { z } from "zod";
import { libraryApiUser, libraryError, routeId } from "@/lib/library/api";
import { libraryAccess, libraryFile } from "@/lib/library/server";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await libraryApiUser();
    const params = new URL(request.url).searchParams;
    const id = routeId((await context.params).id);
    const studio = user.isStudioAdmin && params.get("studio") === "1";
    const item = await libraryFile(id, studio, user.isStudioAdmin);
    if (!item) throw new Error("Arquivo não disponível.");
    const versionId = params.get("version") ?? item.version?.id;
    const url = await libraryAccess(
      id,
      params.get("kind") ?? "pdf",
      studio,
      versionId,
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
