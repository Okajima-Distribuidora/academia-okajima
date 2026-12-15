import "server-only";
import { USER_IMPORT_LIMITS, UserImportError } from "./contracts";
import { validateUserImportFile } from "./file";
import { parseUserImportCorrections } from "./model";
import { readUserImportWorkbook } from "./workbook";

export class UserImportRequestError extends UserImportError {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function readUserImportRequest(request: Request) {
  const limit =
    USER_IMPORT_LIMITS.bytes + USER_IMPORT_LIMITS.correctionsBytes + 128 * 1024;
  const tooLarge = () =>
    new UserImportRequestError("A planilha deve ter até 20 MB.", 413);
  if (Number(request.headers.get("content-length")) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader)
    throw new UserImportError("Selecione uma planilha para analisar.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let form: FormData;
  try {
    form = await new Response(Buffer.concat(chunks), {
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    throw new UserImportError(
      "O envio do arquivo é inválido. Selecione a planilha novamente.",
    );
  }
  const file = form.get("file");
  if (!(file instanceof File))
    throw new UserImportError("Selecione uma planilha para analisar.");
  if (file.size > USER_IMPORT_LIMITS.bytes) throw tooLarge();
  validateUserImportFile(file);
  const rows = await readUserImportWorkbook(
    new Uint8Array(await file.arrayBuffer()),
    parseUserImportCorrections(form.get("corrections")),
  );
  return { fileName: file.name.slice(0, 200), rows, form };
}
