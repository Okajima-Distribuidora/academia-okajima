import { notFound } from "next/navigation";
import { LibraryStudioEditor } from "@/components/library/studio-editor";
import { PublicAccessSettings } from "@/components/studio/public-access-settings";
import { requireStudioUser } from "@/lib/auth/session";
import { getLibraryAnalytics } from "@/lib/library/analytics";
import { listLibraryComments } from "@/lib/library/comments";
import { libraryCatalog, libraryFile } from "@/lib/library/server";
export default async function StudioLibraryFilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagina?: string | string[]; aba?: string }>;
}) {
  const user = await requireStudioUser();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0 || !(await libraryFile(id, true)))
    notFound();
  const { pagina, aba } = await searchParams;
  const commentsPage = Math.min(
    100000,
    Math.max(
      1,
      Math.floor(Number(Array.isArray(pagina) ? pagina[0] : pagina) || 1),
    ),
  );
  const [catalog, comments, analytics] = await Promise.all([
    libraryCatalog({}, true),
    listLibraryComments(id, Number(user.id), true, commentsPage),
    aba === "analises"
      ? getLibraryAnalytics(id, "28d", 1)
      : Promise.resolve(null),
  ]);
  return (
    <LibraryStudioEditor
      publicAccessControl={<PublicAccessSettings kind="arquivo" id={id} />}
      id={id}
      folders={catalog.folders}
      initialComments={comments}
      initialCommentsPage={commentsPage}
      initialAnalytics={analytics ?? undefined}
    />
  );
}
