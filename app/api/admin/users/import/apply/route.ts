import { revalidatePath } from "next/cache";
import { applyUserImportFile } from "@/lib/admin/users/import/apply";
import {
  UserImportConflictError,
  UserImportError,
} from "@/lib/admin/users/import/contracts";
import { parseUserImportUpdates } from "@/lib/admin/users/import/model";
import {
  readUserImportRequest,
  UserImportRequestError,
} from "@/lib/admin/users/import/request";
import { authorizeStudioRequest } from "@/lib/auth/session";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: Request) {
  const authorizationError = await authorizeStudioRequest();
  if (authorizationError) return authorizationError;
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const { rows, form } = await readUserImportRequest(request);
    const result = await applyUserImportFile(
      rows,
      parseUserImportUpdates(form.get("updates")),
    );
    if (result.updated || result.created) {
      revalidatePath("/admin/usuarios");
      revalidatePath("/admin/usuarios/[userId]", "page");
    }
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof UserImportError)
      return Response.json(
        { message: error.message },
        {
          status:
            error instanceof UserImportRequestError
              ? error.status
              : error instanceof UserImportConflictError
                ? 409
                : 422,
          headers,
        },
      );
    return Response.json(
      {
        message:
          "Não foi possível confirmar o resultado da aplicação. Reanalise a planilha antes de tentar novamente.",
      },
      { status: 503, headers },
    );
  }
}
