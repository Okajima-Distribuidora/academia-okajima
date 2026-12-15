import { authorizeStudioRequest } from "@/lib/auth/session";
import { getStudioEngagement } from "@/lib/studio/stats/engagement";
import {
  type EngagementTimeFilter,
  engagementPeriods,
  engagementWindow,
  isEngagementFormat,
} from "@/lib/studio/stats/engagement-contracts";

export async function GET(request: Request) {
  const unauthorized = await authorizeStudioRequest();
  if (unauthorized) return unauthorized;
  const params = new URL(request.url).searchParams;
  const format = params.get("format") ?? "all";
  if (!isEngagementFormat(format)) {
    return Response.json({ message: "Formato inválido." }, { status: 400 });
  }
  const period = params.get("period") ?? "all";
  if (!engagementPeriods.some((item) => item.value === period))
    return Response.json({ message: "Período inválido." }, { status: 400 });
  const time = (
    period === "custom"
      ? {
          period,
          start: params.get("start") ?? "",
          end: params.get("end") ?? "",
        }
      : { period }
  ) as EngagementTimeFilter;
  let range: ReturnType<typeof engagementWindow>;
  try {
    range = engagementWindow(time);
  } catch {
    return Response.json(
      { message: "Intervalo de datas inválido." },
      { status: 400 },
    );
  }
  try {
    return Response.json(await getStudioEngagement(format, range), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { message: "Não foi possível carregar o engajamento." },
      { status: 500 },
    );
  }
}
