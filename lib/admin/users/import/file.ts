import { USER_IMPORT_LIMITS, UserImportError } from "./contracts";

export function validateUserImportFile(file: Pick<File, "name" | "size">) {
  if (!/\.xlsx$/i.test(file.name))
    throw new UserImportError("Selecione uma planilha Excel no formato .xlsx.");
  if (!file.size || file.size > USER_IMPORT_LIMITS.bytes)
    throw new UserImportError(
      "A planilha deve ter até 20 MB e não pode estar vazia.",
    );
}
