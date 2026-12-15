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
  const code =
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    typeof error.code === "string" &&
    /^P\d{4}$/.test(error.code)
      ? error.code
      : undefined;
  const temporaryDatabaseFailure =
    code !== undefined &&
    ["P1001", "P1002", "P1008", "P1017", "P2024", "P2028"].includes(code);
  if (!known || code) {
    // Do not log SQL, request fields, URLs or connection credentials.
    console.error("[library] database operation failed", {
      code: code ?? "unknown",
    });
  }
  return Response.json(
    {
      message: temporaryDatabaseFailure
        ? "O salvamento demorou mais que o esperado. Tente novamente; seus arquivos foram preservados."
        : known && !code
          ? message
          : "Não foi possível concluir a operação. Tente novamente.",
    },
    {
      status:
        error instanceof LibraryStorageUnavailableError
          ? 503
          : temporaryDatabaseFailure
            ? 503
            : !known || code
              ? 500
              : message === "Sessão inválida."
                ? 401
                : message === "Sem permissão."
                  ? 403
                  : 400,
    },
  );
}
