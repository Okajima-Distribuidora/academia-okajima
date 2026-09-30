import {
  commentCommandSchema,
  libraryApiUser,
  libraryError,
  routeId,
} from "@/lib/library/api";
import {
  libraryCommentCommand,
  listLibraryComments,
} from "@/lib/library/comments";
import { libraryFile } from "@/lib/library/server";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const user = await libraryApiUser();
    const id = routeId((await context.params).id);
    if (!(await libraryFile(id, user.isStudioAdmin)))
      return Response.json(
        { message: "Arquivo não disponível." },
        { status: 404 },
      );
    const page = Math.max(
      1,
      Math.floor(Number(new URL(request.url).searchParams.get("page")) || 1),
    );
    return Response.json(
      await listLibraryComments(id, Number(user.id), user.isStudioAdmin, page),
    );
  } catch (e) {
    return libraryError(e);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    const user = await libraryApiUser();
    const id = routeId((await context.params).id);
    await libraryCommentCommand(
      id,
      Number(user.id),
      user.isStudioAdmin,
      commentCommandSchema.parse(await request.json()),
    );
    return Response.json({ ok: true });
  } catch (e) {
    return libraryError(e);
  }
}
