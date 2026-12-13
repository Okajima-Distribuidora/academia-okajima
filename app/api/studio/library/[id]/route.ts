import { getPrisma } from "@/lib/db/prisma";
import { libraryApiUser, libraryError, routeId } from "@/lib/library/api";
import { libraryEngagement } from "@/lib/library/engagement";
import { libraryFile } from "@/lib/library/server";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await libraryApiUser(true);
    const id = routeId((await context.params).id);
    const item = await libraryFile(id, true);
    if (!item)
      return Response.json(
        { message: "Arquivo não encontrado." },
        { status: 404 },
      );
    const versions = await getPrisma().academy_library_versions.findMany({
      where: { post_id: id, status: "ready" },
      orderBy: { number: "desc" },
    });
    const coverUploads = await getPrisma().academy_library_uploads.findMany({
      where: { post_id: id, kind: "cover", status: "complete" },
      orderBy: { created_at: "asc" },
    });
    const removed = await getPrisma().academy_library_cleanup.findMany({
      where: { path: { in: coverUploads.map((c) => c.path) } },
      select: { path: true },
    });
    return Response.json({
      covers: coverUploads
        .filter((c) => !removed.some((r) => r.path === c.path))
        .map((c) => ({
          id: c.id,
          active: c.path === item.post.library_cover_path,
        })),
      engagement: await libraryEngagement(id),
      file: {
        id,
        publicationIssues: item.publicationIssues,
        title: item.post.title,
        description: item.post.description,
        tags: item.post.tags,
        subcategoryId: item.sub?.id ?? null,
        subcategoryIds: item.subcategoryIds,
        active: item.post.active === 1,
        privacy: item.post.library_privacy,
        archived: !!item.post.library_archived_at,
        cover: !!item.post.library_cover_path,
        versionId: item.version?.id ?? null,
      },
      versions: versions.map((v) => ({
        id: v.id,
        number: v.number,
        name: v.name,
        bytes: v.bytes,
        createdAt: v.created_at.toISOString(),
        active: v.id === item.post.library_version_id,
      })),
    });
  } catch (e) {
    return libraryError(e);
  }
}
