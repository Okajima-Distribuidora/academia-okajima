import { revalidatePath, revalidateTag } from "next/cache";
import { auditVimeoChange } from "@/lib/audit/vimeo";

import { authorizeStudioRequest, getCurrentUser } from "@/lib/auth/session";

import { getStudioVideoDownload } from "@/lib/studio/content";

import { videoDownloadDisposition } from "@/lib/studio/content/download-filename";

import { listVimeoVideoThumbnails } from "@/lib/vimeo/videos";

type Context = { params: Promise<{ videoId: string; pictureId: string }> };

async function resolvePicture(context: Context) {
  const { videoId, pictureId } = await context.params;

  if (!/^\d+$/.test(pictureId)) return null;

  const video = await getStudioVideoDownload(videoId);

  if (!video?.vimeoId) return null;

  const uri = `/videos/${video.vimeoId}/pictures/${pictureId}`;

  const picture = (await listVimeoVideoThumbnails(video.vimeoId, true)).find(
    (item) => item.uri === uri,
  );

  return picture ? { video, picture } : null;
}

export async function PATCH(_request: Request, context: Context) {
  const unauthorized = await authorizeStudioRequest();

  if (unauthorized) return unauthorized;

  const actor = await getCurrentUser();

  if (!actor)
    return Response.json({ message: "Não autorizado." }, { status: 401 });

  try {
    const resolved = await resolvePicture(context);

    if (!resolved)
      return Response.json(
        { message: "Miniatura não encontrada." },

        { status: 404 },
      );

    if (!resolved.picture.active) {
      await auditVimeoChange(
        (await context.params).videoId,
        Number(actor.id),
        "cover-select",
        async () => {
          const token = process.env.VIMEO_ACCESS_TOKEN;

          if (!token) throw new Error();

          const response = await fetch(
            `https://api.vimeo.com${resolved.picture.uri}`,

            {
              method: "PATCH",

              headers: {
                Authorization: `Bearer ${token}`,

                Accept: "application/vnd.vimeo.*+json;version=3.4",

                "Content-Type": "application/json",
              },

              body: JSON.stringify({ active: true }),
            },
          );

          if (!response.ok) throw new Error();
        },
        { pictureId: (await context.params).pictureId },
      );
    }

    revalidateTag(`vimeo-video:${resolved.video.vimeoId}`, { expire: 0 });

    revalidatePath("/", "layout");

    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { message: "Não foi possível definir a miniatura principal." },

      { status: 502 },
    );
  }
}

export async function DELETE(_request: Request, context: Context) {
  const unauthorized = await authorizeStudioRequest();

  if (unauthorized) return unauthorized;

  const actor = await getCurrentUser();

  if (!actor)
    return Response.json({ message: "Não autorizado." }, { status: 401 });

  try {
    const resolved = await resolvePicture(context);

    if (!resolved) return Response.json({ ok: true });

    if (resolved.picture.active)
      return Response.json(
        { message: "Escolha outra miniatura principal antes de excluir esta." },

        { status: 409 },
      );

    await auditVimeoChange(
      (await context.params).videoId,
      Number(actor.id),
      "cover-delete",
      async () => {
        const token = process.env.VIMEO_ACCESS_TOKEN;

        if (!token) throw new Error();

        const response = await fetch(
          `https://api.vimeo.com${resolved.picture.uri}`,

          {
            method: "DELETE",

            headers: {
              Authorization: `Bearer ${token}`,

              Accept: "application/vnd.vimeo.*+json;version=3.4",
            },

            redirect: "error",
          },
        );

        if (!response.ok && response.status !== 404) throw new Error();
      },
      { pictureId: (await context.params).pictureId },
    );

    revalidateTag(`vimeo-video:${resolved.video.vimeoId}`, { expire: 0 });

    revalidatePath("/", "layout");

    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { message: "Não foi possível excluir a miniatura." },

      { status: 502 },
    );
  }
}

export async function GET(request: Request, context: Context) {
  const unauthorized = await authorizeStudioRequest();

  if (unauthorized) return unauthorized;

  try {
    const resolved = await resolvePicture(context);

    if (!resolved?.picture.thumbnailUrl)
      return Response.json(
        { message: "Miniatura não encontrada." },

        { status: 404 },
      );

    const response = await fetch(resolved.picture.thumbnailUrl, {
      signal: request.signal,

      redirect: "error",

      cache: "no-store",
    });

    const type = response.headers.get("content-type")?.split(";")[0];

    const extension =
      type === "image/jpeg"
        ? "jpg"
        : type === "image/png"
          ? "png"
          : type === "image/webp"
            ? "webp"
            : null;

    if (!response.ok || !response.body || !extension) throw new Error();

    return new Response(response.body, {
      headers: {
        "Content-Type": type!,

        "Content-Disposition": videoDownloadDisposition(
          `${resolved.video.title} - miniatura`,

          extension,
        ),

        "Cache-Control": "private, no-store",

        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { message: "Não foi possível baixar a miniatura." },

      { status: 502 },
    );
  }
}
