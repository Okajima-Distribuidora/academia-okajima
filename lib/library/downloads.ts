import "server-only";
import { getPrisma } from "@/lib/db/prisma";

// Call only after authorizing the exact version and obtaining its signed URL.
export async function recordLibraryDownload(
  postId: number,
  versionId: string,
  userId: number,
  requestId: string,
) {
  await getPrisma().academy_library_downloads.createMany({
    data: [
      {
        id: requestId,
        post_id: postId,
        version_id: versionId,
        user_id: userId,
      },
    ],
    skipDuplicates: true,
  });
}
