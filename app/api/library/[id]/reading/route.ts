import { libraryApiUser, libraryError, routeId } from "@/lib/library/api";
import { readingSchema, recordReading } from "@/lib/library/engagement";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin)
      return new Response(null, { status: 403 });
    const user = await libraryApiUser();
    const text = await request.text();
    if (text.length > 200_000) return new Response(null, { status: 413 });
    const input = readingSchema.parse(JSON.parse(text));
    const result = await recordReading(
      routeId((await context.params).id),
      Number(user.id),
      input,
      user.isStudioAdmin,
    );
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return libraryError(error);
  }
}
