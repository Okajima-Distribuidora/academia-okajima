import { UserImportError } from "@/lib/admin/users/import/contracts";
import { buildUserImportReport } from "@/lib/admin/users/import/model";
import { findUserImportMatches } from "@/lib/admin/users/import/repository";
import {
  readUserImportRequest,
  UserImportRequestError,
} from "@/lib/admin/users/import/request";
import { authorizeStudioRequest } from "@/lib/auth/session";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  const authorizationError = await authorizeStudioRequest();
  if (authorizationError) return authorizationError;
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const { fileName, rows } = await readUserImportRequest(request);
    return Response.json(
      buildUserImportReport(fileName, rows, await findUserImportMatches(rows)),
      { headers },
    );
  } catch (error) {
    if (error instanceof UserImportError)
      return Response.json(
        { message: error.message },
        {
          status: error instanceof UserImportRequestError ? error.status : 422,
          headers,
        },
      );
    return Response.json(
      {
        message:
          "Não foi possível concluir a análise. Tente novamente; nenhum cadastro foi alterado.",
      },
      { status: 503, headers },
    );
  }
}
