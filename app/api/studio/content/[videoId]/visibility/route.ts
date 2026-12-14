import { revalidatePath } from "next/cache";

import { z } from "zod";

import { authorizeStudioRequest, getCurrentUser } from "@/lib/auth/session";

import {
  getStudioVisibilityLabel,
  updateStudioVideoPrivacy,
} from "@/lib/studio/content";
import { VideoCategoryRequiredError } from "@/lib/studio/content/category-privacy";
import { FeaturedPrivacyConfirmationError } from "@/lib/studio/content/featured-privacy";

const visibilityRequestSchema = z.object({
  privacy: z.union([z.literal(0), z.literal(1), z.literal(2)]),

  confirmFeatured: z.boolean().optional(),

  removeFeatured: z.boolean().optional(),
});

export async function PATCH(
  request: Request,

  context: RouteContext<"/api/studio/content/[videoId]/visibility">,
) {
  const unauthorized = await authorizeStudioRequest();

  if (unauthorized) return unauthorized;

  const actor = await getCurrentUser();

  if (!actor)
    return Response.json({ message: "Não autorizado." }, { status: 401 });

  const body = visibilityRequestSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!body.success) {
    return Response.json(
      { message: "A visibilidade informada é inválida." },

      { status: 400 },
    );
  }

  const { videoId } = await context.params;

  let updated: boolean;

  try {
    updated = await updateStudioVideoPrivacy(
      videoId,

      body.data.privacy,

      body.data,

      Number(actor.id),
    );
  } catch (error) {
    if (
      error instanceof FeaturedPrivacyConfirmationError ||
      error instanceof VideoCategoryRequiredError
    )
      return Response.json({ message: error.message }, { status: 409 });

    throw error;
  }

  if (!updated) {
    return Response.json({ message: "Vídeo não encontrado." }, { status: 404 });
  }

  revalidatePath("/", "layout");

  return Response.json({
    privacy: body.data.privacy,

    visibilityLabel: getStudioVisibilityLabel(body.data.privacy),
  });
}
