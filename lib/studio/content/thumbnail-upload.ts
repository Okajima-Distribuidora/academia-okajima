export const THUMBNAIL_MAX_BYTES = 5 * 1024 * 1024;
export const THUMBNAIL_MAX_COUNT = 5;
export const THUMBNAIL_ACCEPT = "image/jpeg,image/png";

export function thumbnailFileError(file: { size: number; type: string }) {
  if (!["image/jpeg", "image/png"].includes(file.type))
    return "Selecione uma imagem JPG ou PNG.";
  if (file.size === 0 || file.size > THUMBNAIL_MAX_BYTES)
    return "A imagem deve ter até 5 MB e não pode estar vazia.";
  return null;
}
