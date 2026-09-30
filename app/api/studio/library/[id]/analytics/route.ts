import { authorizeStudioRequest } from "@/lib/auth/session";
import { getLibraryAnalytics } from "@/lib/library/analytics";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const unauthorized = await authorizeStudioRequest();
  if (unauthorized) return unauthorized;
  const id = Number((await context.params).id);
  const params = new URL(request.url).searchParams;
  const period = params.get("period") ?? "28d";
  const page = Number(params.get("page") ?? 1);
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !["24h", "7d", "28d"].includes(period)
  )
    return Response.json({ message: "Parâmetros inválidos." }, { status: 400 });
  try {
    const report = await getLibraryAnalytics(
      id,
      period as "24h" | "7d" | "28d",
      page,
    );
    if (!report)
      return Response.json(
        { message: "Arquivo não encontrado." },
        { status: 404 },
      );
    return Response.json(report, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { message: "Não foi possível carregar as análises." },
      { status: 500 },
    );
  }
}
