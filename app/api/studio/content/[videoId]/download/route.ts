import { authorizeStudioRequest } from "@/lib/auth/session";
import { getStudioVideoDownload } from "@/lib/studio/content";
import { videoDownloadDisposition } from "@/lib/studio/content/download-filename";
import { getVimeoDownload } from "@/lib/vimeo/download";

export async function GET(
  request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const unauthorized = await authorizeStudioRequest();
  if (unauthorized) return unauthorized;
  try {
    const { videoId } = await context.params;
    const video = await getStudioVideoDownload(videoId);
    if (!video?.vimeoId)
      return Response.json({ message: "Vídeo indisponível." }, { status: 404 });
    const download = await getVimeoDownload(video.vimeoId, request.signal);
    if (!download)
      return Response.json(
        {
          message:
            "O Vimeo não disponibilizou um arquivo MP4 para download. Verifique o plano e a permissão video_files do token.",
        },
        { status: 409 },
      );
    // Stream the file without buffering a potentially multi-gigabyte video.
    const upstream = await fetch(download.link, {
      cache: "no-store",
      signal: request.signal,
    });
    if (!upstream.ok || !upstream.body)
      throw new Error("Download indisponível");
    return new Response(upstream.body, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": videoDownloadDisposition(video.title),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { message: "Não foi possível baixar o vídeo. Tente novamente." },
      { status: 502 },
    );
  }
}
