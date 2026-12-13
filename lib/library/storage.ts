import "server-only";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { validateUploadMetadata } from "./rules";
import { LibraryStorageUnavailableError } from "./storage-error";

export function libraryStorage() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  if (!url || !key || !bucket) throw new LibraryStorageUnavailableError();
  return {
    client: createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    bucket,
  };
}
export async function validateStoredFile(upload: {
  bucket: string;
  path: string;
  kind: string;
  mime: string;
  bytes: number;
}) {
  const { client } = libraryStorage();
  const { data: info, error: infoError } = await client.storage
    .from(upload.bucket)
    .info(upload.path);
  if (infoError || !info) throw new Error("O envio ainda não foi concluído.");
  // info() returns object properties at the top level; metadata is user-defined.
  const size = Number(info.size);
  if (info.contentType?.split(";")[0] !== upload.mime)
    throw new Error("O formato recebido difere do arquivo selecionado.");
  validateUploadMetadata(upload.kind, upload.mime, size);
  if (size !== upload.bytes)
    throw new Error("O tamanho recebido difere do arquivo selecionado.");
  const { data, error } = await client.storage
    .from(upload.bucket)
    .download(upload.path);
  if (error || !data)
    throw new Error("Não foi possível verificar o arquivo enviado.");
  validateUploadMetadata(upload.kind, upload.mime, data.size);
  if (data.size !== upload.bytes)
    throw new Error("Tamanho de arquivo inválido.");
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (upload.kind === "pdf") {
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")
      throw new Error("Selecione um PDF válido.");
    try {
      const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
      if (pdf.isEncrypted || pdf.getPageCount() < 1) throw new Error("invalid");
    } catch {
      throw new Error(
        "PDF inválido ou protegido por senha. Envie um PDF sem senha.",
      );
    }
  } else {
    const hex = Buffer.from(bytes.slice(0, 12)).toString("hex");
    const valid =
      upload.mime === "image/jpeg"
        ? hex.startsWith("ffd8ff")
        : upload.mime === "image/png"
          ? hex.startsWith("89504e470d0a1a0a")
          : hex.startsWith("52494646") && hex.slice(16) === "57454250";
    if (!valid)
      throw new Error("A imagem não corresponde ao formato informado.");
  }
  return createHash("sha256").update(bytes).digest("hex");
}
export async function signedLibraryUrl(
  bucket: string,
  path: string,
  download?: string,
) {
  const { client } = libraryStorage();
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(path, 300, download ? { download } : undefined);
  if (error || !data) throw new LibraryStorageUnavailableError();
  return data.signedUrl;
}
