import {
  libraryApiUser,
  libraryCommandSchema,
  libraryError,
} from "@/lib/library/api";
import { libraryCatalog, libraryCommand } from "@/lib/library/server";
import {
  libraryPageNumber,
  parseLibraryFilters,
} from "@/lib/library/studio-filters";
export async function GET(request: Request) {
  try {
    await libraryApiUser(true);
    const params = new URL(request.url).searchParams;
    return Response.json(
      await libraryCatalog(
        {
          q: params.get("q")?.slice(0, 200),
          page: libraryPageNumber(params.get("page")),
          view: params.get("view") === "list" ? "list" : "grid",
          studioFilters: parseLibraryFilters(params),
        },
        true,
      ),
    );
  } catch (e) {
    return libraryError(e);
  }
}
export async function POST(request: Request) {
  try {
    const user = await libraryApiUser(true);
    return Response.json(
      await libraryCommand(
        libraryCommandSchema.parse(await request.json()),
        Number(user.id),
      ),
    );
  } catch (e) {
    return libraryError(e);
  }
}
