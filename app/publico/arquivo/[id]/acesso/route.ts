import { signedLibraryUrl } from "@/lib/library/storage";
import { publicContentId } from "@/lib/public-content/contracts";
import { getPublicContent } from "@/lib/public-content/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  };
  const id = publicContentId((await params).id);
  const item = id ? await getPublicContent("arquivo", id) : null;
  if (!item?.version)
    return new Response("Arquivo não disponível.", { status: 404, headers });
  try {
    const { bucket, path, name } = item.version;
    const url = await signedLibraryUrl(
      bucket,
      path,
      new URL(request.url).searchParams.get("download") === "1"
        ? name
        : undefined,
    );
    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: url },
    });
  } catch {
    return new Response("Não foi possível abrir o arquivo. Tente novamente.", {
      status: 503,
      headers,
    });
  }
}
