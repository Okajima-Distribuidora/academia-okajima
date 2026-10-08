import { getCurrentUser } from "@/lib/auth/session";
import { listVideoCommentsPage } from "@/lib/home/catalog";
import { publicShortsQuery } from "@/lib/home/shorts";
import { getVideoReactionSummary } from "@/lib/home/video-reactions";
import { getVimeoVideoPresentation } from "@/lib/vimeo/videos";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/home/shorts/[id]">,
) {
  const user = await getCurrentUser();
  if (!user || user.mustChangePassword)
    return Response.json({ message: "Entre novamente." }, { status: 401 });
  const { id } = await params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)))
    return Response.json({}, { status: 400 });
  const video = await publicShortsQuery()
    .select(["id", "vimeo"])
    .where("id", "=", Number(id))
    .executeTakeFirst();
  if (!video || !/^\d{6,12}$/.test(video.vimeo))
    return Response.json({}, { status: 404 });
  const [presentation, reactions, comments] = await Promise.all([
    getVimeoVideoPresentation(video.vimeo),
    getVideoReactionSummary({ videoId: video.id, userId: Number(user.id) }),
    listVideoCommentsPage({
      videoId: video.id,
      viewerId: Number(user.id),
      includeHidden: user.isStudioAdmin,
    }),
  ]);
  return Response.json(
    {
      thumbnailUrl: presentation?.thumbnailUrl ?? null,
      ...reactions,
      comments,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
