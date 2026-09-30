import "server-only";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
export async function libraryApiUser(studio = false) {
  const user = await getCurrentUser();
  if (!user || user.mustChangePassword) throw new Error("Sessão inválida.");
  if (studio && !user.isStudioAdmin) throw new Error("Sem permissão.");
  return user;
}
export function libraryError(error: unknown) {
  const message =
    error instanceof z.ZodError
      ? "Dados inválidos. Confira os campos."
      : error instanceof Error
        ? error.message
        : "Não foi possível concluir a operação.";
  const known =
    error instanceof z.ZodError ||
    !/prisma|database|sql|connect|constraint|supabase/i.test(message);
  return Response.json(
    {
      message: known
        ? message
        : "Não foi possível concluir a operação. Tente novamente.",
    },
    {
      status:
        message === "Sessão inválida."
          ? 401
          : message === "Sem permissão."
            ? 403
            : 400,
    },
  );
}
const id = z.number().int().positive();
const requestId = z.string().uuid();
export const libraryCommandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("visibility"),
    id,
    privacy: z.enum(["public", "private", "unlisted"]),
    requestId,
  }),
  z.object({
    action: z.literal("remove-cover"),
    id,
    uploadId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("select-cover"),
    id,
    uploadId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("create"),
    title: z.string().trim().min(1).max(300),
  }),
  z.object({
    action: z.literal("save"),
    id,
    title: z.string().trim().min(1).max(300),
    description: z.string().max(500),
    tags: z.string().max(500),
    subcategoryId: id.nullable().optional(),
    subcategoryIds: z.array(id).max(500).optional(),
  }),
  ...(["publish", "unpublish", "archive", "unarchive", "delete"] as const).map(
    (action) => z.object({ action: z.literal(action), id, requestId }),
  ),
  z.object({
    action: z.enum(["restore", "remove-version"]),
    id,
    requestId,
    versionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("upload"),
    id,
    requestId,
    kind: z.enum(["pdf", "cover"]),
    name: z.string().min(1).max(255),
    mime: z.string().max(100),
    bytes: z.number().int().positive(),
  }),
  z.object({ action: z.literal("complete"), id, uploadId: z.string().uuid() }),
]);
export const commentCommandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("comment"),
    text: z.string().trim().min(1).max(2000),
    parentId: id.nullable(),
  }),
  z.object({
    action: z.literal("react"),
    commentId: id,
    reaction: z.enum(["like", "dislike"]).nullable(),
  }),
  z.object({ action: z.literal("hide"), commentId: id, value: z.boolean() }),
  z.object({ action: z.literal("pin"), commentId: id, value: z.boolean() }),
]);
export const routeId = (value: string) =>
  z.coerce.number().int().positive().parse(value);
