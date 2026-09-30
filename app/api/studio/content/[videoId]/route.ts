import { authorizeStudioRequest, getCurrentUser } from "@/lib/auth/session";

import { deleteStudioVideo } from "@/lib/studio/content";

export async function DELETE(
  _request: Request,

  context: RouteContext<"/api/studio/content/[videoId]">,
) {
  const unauthorized = await authorizeStudioRequest();

  if (unauthorized) return unauthorized;

  const actor = await getCurrentUser();

  if (!actor)
    return Response.json({ message: "Não autorizado." }, { status: 401 });

  const { videoId } = await context.params;

  try {
    const deleted = await deleteStudioVideo(videoId, Number(actor.id));

    if (!deleted) {
      return Response.json(
        { message: "Vídeo não encontrado." },
        { status: 404 },
      );
    }

    return new Response(null, { status: 204 });
  } catch {
    return Response.json(
      { message: "Não foi possível excluir o vídeo." },

      { status: 502 },
    );
  }
}
