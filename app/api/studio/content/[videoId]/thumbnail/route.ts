import { revalidatePath, revalidateTag } from "next/cache";
import { auditVimeoChange } from "@/lib/audit/vimeo";

import { authorizeStudioRequest, getCurrentUser } from "@/lib/auth/session";

import { getStudioVideoDownload } from "@/lib/studio/content";

import {
  THUMBNAIL_MAX_BYTES,
  THUMBNAIL_MAX_COUNT,
  thumbnailFileError,
} from "@/lib/studio/content/thumbnail-upload";

import { uploadVimeoThumbnail } from "@/lib/vimeo/thumbnail-upload";

import { listVimeoVideoThumbnails } from "@/lib/vimeo/videos";

export const runtime = "nodejs";

export async function POST(
  request: Request,

  context: { params: Promise<{ videoId: string }> },
) {
  const unauthorized = await authorizeStudioRequest();

  if (unauthorized) return unauthorized;

  const actor = await getCurrentUser();

  if (!actor)
    return Response.json({ message: "Não autorizado." }, { status: 401 });

  const { videoId } = await context.params;

  const video = await getStudioVideoDownload(videoId);

  if (!video?.vimeoId)
    return Response.json(
      { message: "Vídeo indisponível para enviar miniatura." },

      { status: 404 },
    );

  const limit = THUMBNAIL_MAX_BYTES + 64 * 1024;

  const reader = request.body?.getReader();

  if (!reader)
    return Response.json({ message: "Selecione uma imagem." }, { status: 400 });

  const chunks: Uint8Array[] = [];

  let size = 0;

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    size += value.byteLength;

    if (size > limit) {
      await reader.cancel();

      return Response.json(
        { message: "A imagem deve ter até 5 MB." },

        { status: 413 },
      );
    }

    chunks.push(value);
  }

  const body = await new Response(Buffer.concat(chunks), {
    headers: { "Content-Type": request.headers.get("content-type") ?? "" },
  })

    .formData()

    .catch(() => null);

  const file = body?.get("image");

  if (!(file instanceof File))
    return Response.json({ message: "Selecione uma imagem." }, { status: 400 });

  const error = thumbnailFileError(file);

  if (error) return Response.json({ message: error }, { status: 400 });

  try {
    const thumbnails = await listVimeoVideoThumbnails(video.vimeoId, true);

    if (thumbnails.length >= THUMBNAIL_MAX_COUNT)
      return Response.json(
        {
          message:
            "Limite de 5 miniaturas atingido. Exclua uma antes de enviar outra.",
        },

        { status: 409 },
      );

    await auditVimeoChange(videoId, Number(actor.id), "cover-upload", () =>
      uploadVimeoThumbnail(video.vimeoId!, file),
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível enviar a miniatura.",
      },

      { status: 502 },
    );
  }

  revalidateTag(`vimeo-video:${video.vimeoId}`, { expire: 0 });

  revalidatePath("/", "layout");

  return Response.json({ ok: true });
}
