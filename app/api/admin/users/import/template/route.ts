import { createUserImportTemplate } from "@/lib/admin/users/import/workbook";
import { authorizeStudioRequest } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  const authorizationError = await authorizeStudioRequest();
  if (authorizationError) return authorizationError;
  const content = await createUserImportTemplate();
  return new Response(content, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="modelo-usuarios-academia.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
}
