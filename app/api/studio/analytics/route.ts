import { authorizeStudioRequest } from "@/lib/auth/session";
import { getStudioAnalytics } from "@/lib/studio/stats/analytics";

export async function GET(request: Request) {
  const unauthorized = await authorizeStudioRequest();
  if (unauthorized) return unauthorized;
  const params = new URL(request.url).searchParams;
  const period = params.get("period") ?? "28d";
  const page = Number(params.get("page") ?? 1);
  if (
    !["24h", "7d", "28d"].includes(period) ||
    !Number.isSafeInteger(page) ||
    page < 1
  )
    return Response.json(
      { message: "Período ou página inválidos." },
      { status: 400 },
    );
  try {
    const result = await getStudioAnalytics(
      period as "24h" | "7d" | "28d",
      page,
      params.get("video") || undefined,
    );
    if (!result)
      return Response.json(
        { message: "Vídeo não encontrado." },
        { status: 404 },
      );
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { message: "Não foi possível carregar as análises." },
      { status: 500 },
    );
  }
}
