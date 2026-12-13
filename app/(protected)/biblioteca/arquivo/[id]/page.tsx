import Link from "@/components/navigation/app-link";
import { notFound } from "next/navigation";
import { LibraryComments } from "@/components/library/comments";
import { PdfReader } from "@/components/library/pdf-reader";
import { requireUser } from "@/lib/auth/session";
import { libraryFile } from "@/lib/library/server";
export default async function LibraryFilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const item = await libraryFile(id, false, user.isStudioAdmin);
  if (!item) notFound();
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="flex flex-col gap-6 p-5 sm:p-8"
    >
      <nav
        aria-label="Caminho do arquivo"
        className="flex flex-wrap gap-2 text-sm text-muted-foreground"
      >
        <Link href="/biblioteca">Biblioteca</Link>
        <span>/</span>
        <Link href={`/biblioteca?category=${item.category!.id}`}>
          {item.category!.name}
        </Link>
        <span>/</span>
        <Link
          href={`/biblioteca?category=${item.category!.id}&subcategory=${item.sub!.id}`}
        >
          {item.sub!.name}
        </Link>
      </nav>
      <header>
        <h1 className="text-2xl font-semibold">{item.post.title}</h1>
        <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
          {item.post.description}
        </p>
      </header>
      <PdfReader id={id} />
      <LibraryComments
        id={id}
        moderator={user.isStudioAdmin}
        viewerName={user.name}
      />
    </main>
  );
}
