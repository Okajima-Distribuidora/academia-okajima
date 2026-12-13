import { z } from "zod";
import { LibraryStorageUnavailableError } from "./storage-error";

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
        error instanceof LibraryStorageUnavailableError
          ? 503
          : message === "Sessão inválida."
            ? 401
            : message === "Sem permissão."
              ? 403
              : 400,
    },
  );
}
