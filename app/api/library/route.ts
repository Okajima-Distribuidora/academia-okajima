import { libraryApiUser, libraryError } from "@/lib/library/api";
import { libraryCatalog } from "@/lib/library/server";
export async function GET(request: Request) {
  try {
    await libraryApiUser();
    const params = new URL(request.url).searchParams;
    return Response.json(
      await libraryCatalog({
        q: params.get("q")?.slice(0, 200),
        category: Number(params.get("category")) || undefined,
        subcategory: Number(params.get("subcategory")) || undefined,
        page: Math.max(1, Math.floor(Number(params.get("page")) || 1)),
      }),
    );
  } catch (e) {
    return libraryError(e);
  }
}
